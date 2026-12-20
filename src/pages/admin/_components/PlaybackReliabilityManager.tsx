import { useCallback, useEffect, useState } from "react";
import { RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button.tsx";
import { apiUrl } from "@/lib/api-url.ts";

type ReliabilityChannel = {
  channelId: string;
  channelName: string | null;
  providerHost: string;
  attempts: number;
  successes: number;
  successRate: number;
  averageManifestResponseMs: number | null;
  averageFirstFrameMs: number | null;
  averageSegmentLoadMs: number | null;
  averageBufferingCount: number;
  httpErrorCount: number;
  lastSuccessfulAt: number | null;
};

function parseChannels(value: unknown): ReliabilityChannel[] {
  if (!value || typeof value !== "object" || !("channels" in value)) {
    throw new Error("The reliability response is invalid.");
  }
  const channels = value.channels;
  if (!Array.isArray(channels)) {
    throw new Error("The reliability response is invalid.");
  }
  const rows: unknown[] = channels;
  return rows.map((entry) => {
    if (!entry || typeof entry !== "object") {
      throw new Error("The reliability response contains an invalid channel.");
    }
    const row = entry as Record<string, unknown>;
    const channelId = row.channelId;
    const channelName = row.channelName;
    const providerHost = row.providerHost;
    const attempts = row.attempts;
    const successes = row.successes;
    const successRate = row.successRate;
    const averageManifestResponseMs = row.averageManifestResponseMs;
    const averageFirstFrameMs = row.averageFirstFrameMs;
    const averageSegmentLoadMs = row.averageSegmentLoadMs;
    const averageBufferingCount = row.averageBufferingCount;
    const httpErrorCount = row.httpErrorCount;
    const lastSuccessfulAt = row.lastSuccessfulAt;
    if (
      typeof channelId !== "string" ||
      !(typeof channelName === "string" || channelName === null) ||
      typeof providerHost !== "string" ||
      typeof attempts !== "number" ||
      typeof successes !== "number" ||
      typeof successRate !== "number" ||
      typeof averageBufferingCount !== "number" ||
      typeof httpErrorCount !== "number" ||
      !(
        typeof averageManifestResponseMs === "number" ||
        averageManifestResponseMs === null
      ) ||
      !(typeof averageFirstFrameMs === "number" || averageFirstFrameMs === null) ||
      !(typeof averageSegmentLoadMs === "number" || averageSegmentLoadMs === null) ||
      !(typeof lastSuccessfulAt === "number" || lastSuccessfulAt === null)
    ) {
      throw new Error("The reliability response contains an invalid channel.");
    }
    return {
      channelId,
      channelName,
      providerHost,
      attempts,
      successes,
      successRate,
      averageManifestResponseMs,
      averageFirstFrameMs,
      averageSegmentLoadMs,
      averageBufferingCount,
      httpErrorCount,
      lastSuccessfulAt,
    };
  });
}

function formatDuration(value: number | null): string {
  return value === null ? "—" : `${value} ms`;
}

export default function PlaybackReliabilityManager() {
  const [channels, setChannels] = useState<ReliabilityChannel[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const response = await fetch(apiUrl("/api/playback-metrics"), {
        cache: "no-store",
      });
      if (!response.ok) {
        const body = (await response.json().catch(() => null)) as {
          error?: string;
        } | null;
        throw new Error(body?.error ?? "Could not load playback metrics.");
      }
      setChannels(parseChannels(await response.json()));
    } catch (loadError) {
      setError(
        loadError instanceof Error
          ? loadError.message
          : "Could not load playback metrics.",
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  return (
    <section className="space-y-4">
      <div className="flex items-start justify-between gap-4">
        <div>
          <h1 className="text-lg font-semibold">Playback reliability</h1>
          <p className="text-sm text-muted-foreground">
            Anonymous playback aggregates from the last 30 days. Metrics appear
            after users play or fail to start a channel.
          </p>
        </div>
        <Button
          variant="secondary"
          size="sm"
          onClick={() => void refresh()}
          disabled={loading}
          className="gap-2"
        >
          <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
          Refresh
        </Button>
      </div>

      {error && (
        <p role="alert" className="rounded-md border border-destructive/30 p-3 text-sm text-destructive">
          {error}
        </p>
      )}

      {!error && !loading && channels.length === 0 && (
        <p className="rounded-md border border-border p-6 text-center text-sm text-muted-foreground">
          No playback reports yet. Reports are recorded when a selected channel
          starts playing or fails to start.
        </p>
      )}

      {channels.length > 0 && (
        <div className="overflow-x-auto rounded-lg border border-border">
          <table className="w-full min-w-[1120px] text-left text-sm">
            <thead className="bg-muted/40 text-xs uppercase text-muted-foreground">
              <tr>
                <th className="px-3 py-2">Channel</th>
                <th className="px-3 py-2">Provider</th>
                <th className="px-3 py-2">Attempts</th>
                <th className="px-3 py-2">Success</th>
                <th className="px-3 py-2">Manifest</th>
                <th className="px-3 py-2">First frame</th>
                <th className="px-3 py-2">Segment avg.</th>
                <th className="px-3 py-2">Buffering</th>
                <th className="px-3 py-2">HTTP errors</th>
                <th className="px-3 py-2">Last success</th>
              </tr>
            </thead>
            <tbody>
              {channels.map((channel) => (
                <tr
                  key={`${channel.channelId}:${channel.providerHost}`}
                  className="border-t border-border/60"
                >
                  <td className="px-3 py-2 font-medium">
                    {channel.channelName ?? channel.channelId}
                  </td>
                  <td className="px-3 py-2 font-mono text-xs">
                    {channel.providerHost}
                  </td>
                  <td className="px-3 py-2">{channel.attempts}</td>
                  <td className="px-3 py-2">
                    {channel.successRate}% ({channel.successes})
                  </td>
                  <td className="px-3 py-2">
                    {formatDuration(channel.averageManifestResponseMs)}
                  </td>
                  <td className="px-3 py-2">
                    {formatDuration(channel.averageFirstFrameMs)}
                  </td>
                  <td className="px-3 py-2">
                    {formatDuration(channel.averageSegmentLoadMs)}
                  </td>
                  <td className="px-3 py-2">
                    {channel.averageBufferingCount.toFixed(1)}
                  </td>
                  <td className="px-3 py-2">{channel.httpErrorCount}</td>
                  <td className="px-3 py-2 text-xs">
                    {channel.lastSuccessfulAt === null
                      ? "Never"
                      : new Date(
                          channel.lastSuccessfulAt * 1000,
                        ).toLocaleString()}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
