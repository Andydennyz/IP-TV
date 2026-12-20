import { useEffect, useRef, useState, forwardRef } from "react";
import { Loader2, AlertTriangle, Tv, Wifi, Info, RotateCw } from "lucide-react";
import { cn } from "@/lib/utils.ts";
import { motion, AnimatePresence } from "motion/react";
import { useHlsPlayer } from "../_hooks/use-hls-player.ts";
import QualityMenu from "./QualityMenu.tsx";
import type { ChannelWithLogo } from "../_lib/types.ts";
import ChannelLogo from "./ChannelLogo.tsx";

type Channel = ChannelWithLogo;

type Props = {
  channel: Channel | null;
  isAppLoading: boolean;
  onInfoToggle: () => void;
  infoOpen: boolean;
};

export default forwardRef<HTMLVideoElement, Props>(function VideoPlayer(
  { channel, isAppLoading, onInfoToggle, infoOpen },
  ref
) {
  const internalRef = useRef<HTMLVideoElement>(null);
  // Use the forwarded ref if provided, otherwise fall back to internal
  const videoRef = (ref as React.RefObject<HTMLVideoElement | null>) ?? internalRef;
  const overlayTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [showOverlay, setShowOverlay] = useState(false);

  const { status, options, quality, activeHeight, selectQuality, retry } = useHlsPlayer(
    videoRef,
    channel?.streamUrl ?? null,
    channel?._id ?? null,
  );
  const isStreamLoading = status === "connecting";
  const isBuffering = status === "buffering";
  const hasError = status === "error";

  // Briefly show the "Now Playing" overlay on channel switch
  useEffect(() => {
    if (!channel) return;
    setShowOverlay(true);
    overlayTimerRef.current = setTimeout(() => setShowOverlay(false), 4500);
    return () => {
      if (overlayTimerRef.current) clearTimeout(overlayTimerRef.current);
    };
  }, [channel]);

  return (
    <div className="flex-1 flex flex-col bg-black overflow-hidden relative min-w-0 min-h-0">
      {/* Main video element */}
      <video
        ref={videoRef}
        className="w-full h-full object-contain"
        controls
        playsInline
      />

      {/* ── Overlay states ── */}

      {/* No signal – nothing selected yet */}
      {!channel && !isAppLoading && (
        <div className="absolute inset-0 flex flex-col items-center justify-center bg-[#070710]">
          {/* Subtle TV scan-line texture */}
          <div
            className="absolute inset-0 pointer-events-none opacity-[0.04]"
            style={{
              backgroundImage:
                "repeating-linear-gradient(0deg, transparent, transparent 2px, rgba(255,255,255,1) 2px, rgba(255,255,255,1) 4px)",
            }}
          />
          <Tv className="w-20 h-20 text-white/8 mb-5" />
          <p className="text-white/20 text-base font-light tracking-[0.4em] uppercase">
            No Signal
          </p>
          <p className="text-white/10 text-xs mt-2 tracking-wider">
            Select a channel from the list
          </p>
        </div>
      )}

      {/* App loading – fetching data */}
      {isAppLoading && (
        <div className="absolute inset-0 flex flex-col items-center justify-center bg-[#070710]">
          <Loader2 className="w-7 h-7 text-primary animate-spin mb-3" />
          <p className="text-muted-foreground text-sm tracking-wide">Loading channels…</p>
        </div>
      )}

      {/* Stream connecting */}
      {channel && isStreamLoading && (
        <div
          role="status"
          aria-live="polite"
          className="absolute inset-0 flex flex-col items-center justify-center bg-black/85 backdrop-blur-sm"
        >
          <span className="sr-only">Loading stream</span>
          <div
            aria-hidden="true"
            className="mb-3 flex items-center gap-0.5 pr-[0.45em] text-sm font-semibold tracking-[0.45em] text-white/90 sm:text-base"
          >
            {"LOADING".split("").map((letter, index) => (
              <span
                key={`${letter}-${index}`}
                className="focus-loading-letter"
                style={{ animationDelay: `${index * 110}ms` }}
              >
                {letter}
              </span>
            ))}
          </div>
          <p className="text-white/50 text-sm">
            Connecting to{" "}
            <span className="text-white/70 font-medium">{channel.name}</span>…
          </p>
        </div>
      )}

      {/* Mid-stream buffering / recovery */}
      {channel && isBuffering && (
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
          <div className="flex items-center gap-2 bg-black/70 backdrop-blur-sm rounded-full px-4 py-2 border border-white/10">
            <Loader2 className="w-4 h-4 text-primary animate-spin" />
            <span className="text-white/70 text-xs">Buffering…</span>
          </div>
        </div>
      )}

      {/* Stream error */}
      {channel && hasError && !isStreamLoading && (
        <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/92">
          <AlertTriangle className="w-12 h-12 text-yellow-500/80 mb-4" />
          <p className="text-white font-semibold text-lg tracking-wide">Stream Unavailable</p>
          <p className="text-white/40 text-sm mt-1.5">
            Could not connect to{" "}
            <span className="text-white/60">{channel.name}</span>
          </p>
          <button
            onClick={retry}
            className="mt-5 flex items-center gap-2 px-4 py-2 rounded-lg bg-primary text-primary-foreground text-sm font-semibold cursor-pointer hover:opacity-90"
          >
            <RotateCw className="w-4 h-4" />
            Try again
          </button>
          <p className="text-white/20 text-xs mt-4 tracking-wider">
            Or select another channel
          </p>
        </div>
      )}

      {/* Top-left controls – always visible when a channel is selected */}
      {channel && !isAppLoading && (
        <div className="absolute top-4 left-4 z-10 flex items-center gap-2">
          <button
            onClick={onInfoToggle}
            title={infoOpen ? "Close channel info" : "Open channel info"}
            className={cn(
              "flex items-center gap-1.5 px-3 py-1.5 rounded-lg",
              "text-[11px] font-semibold border transition-all duration-150 cursor-pointer",
              infoOpen
                ? "bg-primary/20 border-primary/40 text-primary"
                : "bg-black/50 border-white/10 text-white/60 hover:text-white hover:bg-black/70"
            )}
          >
            <Info className="w-3.5 h-3.5" />
            Info
          </button>
          <QualityMenu
            options={options}
            quality={quality}
            activeHeight={activeHeight}
            onSelect={selectQuality}
          />
        </div>
      )}

      {/* Now Playing overlay – fades in on channel switch, auto-dismisses */}
      <AnimatePresence>
        {showOverlay && channel && !isStreamLoading && !hasError && (
          <motion.div
            initial={{ opacity: 0, x: -16 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -16 }}
            transition={{ duration: 0.25, ease: "easeOut" }}
            className={cn(
              "absolute bottom-20 left-5 flex items-center gap-3",
              "bg-black/70 backdrop-blur-md rounded-xl px-4 py-3",
              "border border-white/10 shadow-xl"
            )}
          >
            {/* Channel logo badge */}
            <ChannelLogo
              name={channel.name}
              color={channel.logoColor}
              logoUrl={channel.logoUrl}
              className="w-10 h-10 rounded-lg text-xs shadow-none"
            />

            {/* Info */}
            <div>
              <p className="text-white/40 text-[9px] uppercase tracking-widest mb-0.5">
                Now Playing
              </p>
              <p className="text-white font-semibold text-sm leading-tight">{channel.name}</p>
              <p className="text-white/30 text-[10px] mt-0.5">CH {channel.number}</p>
            </div>

            {/* Live badge */}
            {channel.isLive && (
              <div className="ml-1 flex items-center gap-1.5 text-red-400 border-l border-white/10 pl-3">
                <Wifi className="w-3.5 h-3.5" />
                <span className="text-[9px] font-bold uppercase tracking-widest">Live</span>
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Channel number badge – top-right corner while overlay is shown */}
      <AnimatePresence>
        {showOverlay && channel && (
          <motion.div
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.9 }}
            transition={{ duration: 0.2 }}
            className="absolute top-5 right-5 bg-black/60 backdrop-blur-sm rounded-lg px-3 py-2 border border-white/10"
          >
            <p className="text-white/30 text-[9px] uppercase tracking-widest">CH</p>
            <p className="text-white font-bold text-lg tabular-nums leading-tight">
              {channel.number}
            </p>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
});
