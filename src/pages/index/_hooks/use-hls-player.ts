import { useCallback, useEffect, useRef, useState, type RefObject } from "react";
import Hls from "hls.js";
import { toast } from "sonner";
import { apiUrl } from "@/lib/api-url.ts";
import {
  buildQualityOptions,
  loadQualityPref,
  pickQualityOption,
  saveQualityPref,
  type QualityOption,
  type QualityPref,
} from "../_lib/quality.ts";

export type PlayerStatus = "idle" | "connecting" | "playing" | "buffering" | "error";

const MAX_STARTUP_RETRIES = 1;
const MAX_PLAYBACK_RETRIES = 6;
const MAX_RETRY_DELAY_MS = 8_000;
const STARTUP_TIMEOUT_MS = 25_000;
const MAX_METRIC_DURATION_MS = 300_000;
const MAX_METRIC_SEGMENTS = 10_000;
const STALL_WINDOW_MS = 45_000;
const STALLS_BEFORE_STEP_DOWN = 3;
const WATCHDOG_INTERVAL_MS = 2_000;
const MEDIA_ERROR_RESET_MS = 20_000;
const LIVE_EDGE_RESYNC_GAP_S = 20;

const retryPolicy = (maxNumRetry: number) => ({
  maxNumRetry,
  retryDelayMs: 500,
  maxRetryDelayMs: MAX_RETRY_DELAY_MS,
  backoff: "exponential" as const,
});

const loadPolicy = (
  maxTimeToFirstByteMs: number,
  maxLoadTimeMs: number,
  timeoutRetries: number,
  errorRetries: number
) => ({
  default: {
    maxTimeToFirstByteMs,
    maxLoadTimeMs,
    timeoutRetry: retryPolicy(timeoutRetries),
    errorRetry: retryPolicy(errorRetries),
  },
});

/**
 * Drives an HLS stream on a <video> element with:
 * - a 720p default (user choice is remembered), or automatic adaptive quality
 * - exponential-backoff retries and layered recovery for network/media errors
 * - a stall watchdog that nudges, re-syncs to the live edge, then reloads
 * - automatic step-down to a lighter quality when the connection keeps stalling
 */
export function useHlsPlayer(
  videoRef: RefObject<HTMLVideoElement | null>,
  streamUrl: string | null,
  channelId: string | null,
) {
  const hlsRef = useRef<Hls | null>(null);
  const optionsRef = useRef<QualityOption[]>([]);

  const [quality, setQuality] = useState<QualityPref>(loadQualityPref);
  const qualityRef = useRef<QualityPref>(quality);

  const [status, setStatus] = useState<PlayerStatus>("idle");
  const [options, setOptions] = useState<QualityOption[]>([]);
  const [activeHeight, setActiveHeight] = useState<number | null>(null);
  const [attempt, setAttempt] = useState(0);

  const applyQuality = useCallback((pref: QualityPref, isInitial = false) => {
    qualityRef.current = pref;
    setQuality(pref);
    const hls = hlsRef.current;
    if (!hls) return;
    const target = pickQualityOption(optionsRef.current, pref);
    const levelIndex = target ? target.levelIndex : -1;
    // Initial pick has no buffer to flush; later switches wait for the next segment
    // so playback is not interrupted.
    if (isInitial) hls.currentLevel = levelIndex;
    else hls.nextLevel = levelIndex;
  }, []);

  const selectQuality = useCallback(
    (pref: QualityPref) => {
      saveQualityPref(pref);
      applyQuality(pref);
    },
    [applyQuality]
  );

  const retry = useCallback(() => setAttempt((a) => a + 1), []);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;

    optionsRef.current = [];
    setOptions([]);
    setActiveHeight(null);

    if (!streamUrl) {
      video.removeAttribute("src");
      video.load();
      return;
    }

    setStatus("connecting");

    const cleanups: Array<() => void> = [];
    const startedAt = performance.now();
    const metrics = {
      manifestResponseMs: null as number | null,
      firstFrameMs: null as number | null,
      segmentLoadMsTotal: 0,
      segmentCount: 0,
      bufferingCount: 0,
      httpErrorCount: 0,
    };
    let hasPlayableData = false;
    let metricsSent = false;
    const sendMetrics = (force = false) => {
      if (metricsSent || (!force && metrics.firstFrameMs === null)) return;
      metricsSent = true;
      if (import.meta.env.DEV || !channelId) return;

      const report = {
        channelId,
        success: metrics.firstFrameMs !== null,
        manifestResponseMs: metrics.manifestResponseMs,
        firstFrameMs: metrics.firstFrameMs,
        segmentLoadMsTotal: metrics.segmentLoadMsTotal,
        segmentCount: metrics.segmentCount,
        bufferingCount: metrics.bufferingCount,
        httpErrorCount: metrics.httpErrorCount,
      };
      void fetch(apiUrl("/api/playback-metrics"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(report),
        keepalive: true,
      })
        .then((response) => {
          if (!response.ok) {
            console.warn("Playback metrics were not accepted", response.status);
          }
        })
        .catch((error: unknown) => {
          console.warn("Could not submit playback metrics", error);
        });
    };
    const recordFirstFrame = () => {
      if (metrics.firstFrameMs === null) {
        metrics.firstFrameMs = Math.min(
          MAX_METRIC_DURATION_MS,
          Math.max(0, Math.round(performance.now() - startedAt)),
        );
      }
      setStatus("playing");
    };
    const listen = (target: EventTarget, type: string, handler: EventListener) => {
      target.addEventListener(type, handler);
      cleanups.push(() => target.removeEventListener(type, handler));
    };
    const markBuffering = () => setStatus((s) => (s === "connecting" ? s : "buffering"));

    listen(video, "playing", recordFirstFrame);
    listen(video, "canplay", () => {
      hasPlayableData = true;
      setStatus("playing");
    });
    listen(video, "waiting", () => {
      metrics.bufferingCount = Math.min(1_000, metrics.bufferingCount + 1);
      markBuffering();
    });
    listen(window, "pagehide", () => sendMetrics());

    let nativeStartupTimer: ReturnType<typeof setTimeout> | null = null;
    // Safari plays HLS natively: no quality control, but still report state.
    if (!Hls.isSupported()) {
      if (video.canPlayType("application/vnd.apple.mpegurl")) {
        nativeStartupTimer = setTimeout(() => {
          if (!hasPlayableData) {
            setStatus("error");
            sendMetrics(true);
          }
        }, STARTUP_TIMEOUT_MS);
        video.src = streamUrl;
        listen(video, "loadedmetadata", () => void video.play().catch(() => {}));
        listen(video, "error", () => {
          if (nativeStartupTimer) clearTimeout(nativeStartupTimer);
          setStatus("error");
          sendMetrics(true);
        });
      } else {
        setStatus("error");
        sendMetrics(true);
      }
      return () => {
        sendMetrics();
        if (nativeStartupTimer) clearTimeout(nativeStartupTimer);
        cleanups.forEach((fn) => fn());
        video.removeAttribute("src");
        video.load();
      };
    }

    const hls = new Hls({
      enableWorker: true,
      lowLatencyMode: false,
      // Keep a modest forward buffer; a bigger cushion behind the live edge
      // is what actually absorbs network jitter on live streams.
      maxBufferLength: 30,
      maxMaxBufferLength: 60,
      maxBufferSize: 60 * 1000 * 1000,
      maxBufferHole: 0.5,
      backBufferLength: 15,
      liveSyncDurationCount: 4,
      liveMaxLatencyDurationCount: 10,
      startFragPrefetch: true,
      // Conservative bandwidth use when adapting, so we pick sustainable quality
      abrEwmaDefaultEstimate: 2_500_000,
      abrBandWidthFactor: 0.8,
      abrBandWidthUpFactor: 0.6,
      fragLoadPolicy: loadPolicy(8_000, 20_000, 1, 2),
      playlistLoadPolicy: loadPolicy(6_000, 12_000, 0, 1),
      manifestLoadPolicy: loadPolicy(5_000, 10_000, 0, 0),
    });
    hlsRef.current = hls;

    let failed = false;
    let networkRetries = 0;
    let mediaRecoveries = 0;
    let lastMediaErrorAt = 0;
    let stallTimes: number[] = [];
    let retryTimer: ReturnType<typeof setTimeout> | null = null;
    let startupTimer: ReturnType<typeof setTimeout> | null = null;

    const fail = () => {
      if (failed) return;
      failed = true;
      if (retryTimer) clearTimeout(retryTimer);
      if (startupTimer) clearTimeout(startupTimer);
      hls.stopLoad();
      setStatus("error");
      sendMetrics(true);
    };

    const reloadSource = () => {
      hls.stopLoad();
      hls.detachMedia();
      hls.loadSource(streamUrl);
      hls.attachMedia(video);
    };

    const jumpToLiveEdge = () => {
      const edge = hls.liveSyncPosition;
      if (edge !== null && edge > video.currentTime) video.currentTime = edge;
      else hls.startLoad();
    };

    // Too many stalls at a fixed quality: drop one step so playback stays smooth.
    const stepDownQuality = () => {
      const pref = qualityRef.current;
      if (pref === "auto") return; // adaptive mode already reacts on its own
      const current = pickQualityOption(optionsRef.current, pref);
      if (!current) return;
      const lower = optionsRef.current.find((o) => o.height < current.height);
      if (!lower) return;
      applyQuality(lower.height); // not saved: only this session adapts down
      toast.info(`Slow connection - switched to ${lower.label}`);
    };

    const registerStall = () => {
      const now = Date.now();
      stallTimes = [...stallTimes.filter((t) => now - t < STALL_WINDOW_MS), now];
      if (stallTimes.length >= STALLS_BEFORE_STEP_DOWN) {
        stallTimes = [];
        stepDownQuality();
      }
    };

    const recoverNetwork = (details: string) => {
      const retryLimit =
        metrics.firstFrameMs === null
          ? MAX_STARTUP_RETRIES
          : MAX_PLAYBACK_RETRIES;
      if (networkRetries >= retryLimit) {
        fail();
        return;
      }
      networkRetries += 1;
      markBuffering();
      const delay =
        metrics.firstFrameMs === null
          ? 500
          : Math.min(1000 * 2 ** (networkRetries - 1), MAX_RETRY_DELAY_MS);
      const manifestFailed =
        details === Hls.ErrorDetails.MANIFEST_LOAD_ERROR ||
        details === Hls.ErrorDetails.MANIFEST_LOAD_TIMEOUT;
      retryTimer = setTimeout(() => {
        if (manifestFailed) hls.loadSource(streamUrl);
        else hls.startLoad();
      }, delay);
    };

    const recoverMedia = () => {
      const now = Date.now();
      if (now - lastMediaErrorAt > MEDIA_ERROR_RESET_MS) mediaRecoveries = 0;
      lastMediaErrorAt = now;
      mediaRecoveries += 1;
      if (mediaRecoveries > 3) {
        fail();
        return;
      }
      if (mediaRecoveries === 2) hls.swapAudioCodec();
      hls.recoverMediaError();
    };

    hls.on(Hls.Events.MANIFEST_LOADED, (_event, data) => {
      const responseTime = data.stats.loading.end - data.stats.loading.start;
      if (Number.isFinite(responseTime) && responseTime >= 0) {
        metrics.manifestResponseMs = Math.min(
          MAX_METRIC_DURATION_MS,
          Math.round(responseTime),
        );
      }
    });

    hls.on(Hls.Events.MANIFEST_PARSED, () => {
      const built = buildQualityOptions(hls.levels);
      optionsRef.current = built;
      setOptions(built);
      applyQuality(qualityRef.current, true);
      void video.play().catch(() => {});
    });

    hls.on(Hls.Events.LEVEL_SWITCHED, (_event, data) => {
      const height = hls.levels[data.level]?.height ?? 0;
      setActiveHeight(height > 0 ? height : null);
    });

    hls.on(Hls.Events.FRAG_LOADED, (_event, data) => {
      networkRetries = 0;
      const loading = data.frag.stats.loading;
      const duration = loading.end - loading.start;
      if (
        data.frag.type === "main" &&
        data.frag.sn !== "initSegment" &&
        Number.isFinite(duration) &&
        duration >= 0 &&
        duration <= MAX_METRIC_DURATION_MS &&
        metrics.segmentCount < MAX_METRIC_SEGMENTS &&
        metrics.segmentLoadMsTotal + duration <= MAX_METRIC_DURATION_MS * 10
      ) {
        metrics.segmentLoadMsTotal += Math.round(duration);
        metrics.segmentCount += 1;
      }
    });

    hls.on(Hls.Events.ERROR, (_event, data) => {
      if (
        typeof data.response?.code === "number" &&
        data.response.code >= 400
      ) {
        metrics.httpErrorCount = Math.min(1_000, metrics.httpErrorCount + 1);
      }
      if (data.details === Hls.ErrorDetails.BUFFER_STALLED_ERROR) {
        registerStall();
        return;
      }
      if (!data.fatal) return;
      if (data.type === Hls.ErrorTypes.NETWORK_ERROR) recoverNetwork(data.details);
      else if (data.type === Hls.ErrorTypes.MEDIA_ERROR) recoverMedia();
      else fail();
    });

    startupTimer = setTimeout(() => {
      if (!failed && !hasPlayableData) fail();
    }, STARTUP_TIMEOUT_MS);

    // Watchdog: escalate gently when playback is frozen but nothing reported an error.
    let lastTime = -1;
    let stuckTicks = 0;
    const watchdog = setInterval(() => {
      const isPlaying = !failed && !video.paused && !video.ended && !video.seeking;
      if (!isPlaying || video.currentTime !== lastTime) {
        lastTime = video.currentTime;
        stuckTicks = 0;
        return;
      }
      stuckTicks += 1;
      markBuffering();
      if (stuckTicks === 3) jumpToLiveEdge();
      else if (stuckTicks === 6) hls.recoverMediaError();
      else if (stuckTicks >= 9) {
        stuckTicks = 0;
        reloadSource();
      }
    }, WATCHDOG_INTERVAL_MS);
    cleanups.push(() => clearInterval(watchdog));

    // Connection came back: resume right away instead of waiting for backoff.
    listen(window, "online", () => {
      if (failed) setAttempt((a) => a + 1);
      else hls.startLoad();
    });

    // Returning to a background tab: skip ahead if we fell far behind live.
    listen(document, "visibilitychange", () => {
      if (document.visibilityState !== "visible" || video.paused) return;
      const edge = hls.liveSyncPosition;
      if (edge !== null && edge - video.currentTime > LIVE_EDGE_RESYNC_GAP_S) {
        video.currentTime = edge;
      }
    });

    hls.loadSource(streamUrl);
    hls.attachMedia(video);

    return () => {
      sendMetrics();
      cleanups.forEach((fn) => fn());
      if (retryTimer) clearTimeout(retryTimer);
      if (startupTimer) clearTimeout(startupTimer);
      hls.destroy();
      hlsRef.current = null;
    };
  }, [videoRef, streamUrl, channelId, attempt, applyQuality]);

  return {
    status: streamUrl ? status : "idle",
    options,
    quality,
    activeHeight,
    selectQuality,
    retry,
  };
}
