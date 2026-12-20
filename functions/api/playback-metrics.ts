import {
  capacitorCorsHeaders,
  isCapacitorAndroidOrigin,
} from "../_shared/cors";

interface D1Statement {
  first<T>(): Promise<T | null>;
  all<T>(): Promise<{ results: T[] }>;
  run(): Promise<unknown>;
  bind(...values: (string | number | null)[]): D1Statement;
}

interface D1Binding {
  prepare(query: string): D1Statement;
}

interface PagesFunctionContext {
  env: { DB: D1Binding };
  request: Request;
}

interface PlaybackReport {
  channelId: string;
  success: boolean;
  manifestResponseMs: number | null;
  firstFrameMs: number | null;
  segmentLoadMsTotal: number;
  segmentCount: number;
  bufferingCount: number;
  httpErrorCount: number;
}

interface ReliabilityRow {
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
}

const JSON_HEADERS = {
  "Cache-Control": "no-store",
  "Content-Type": "application/json; charset=utf-8",
};
const MAX_DURATION_MS = 300_000;
const MAX_SEGMENTS_PER_SESSION = 10_000;
const MAX_COUNTER = 1_000;
const RETENTION_DAYS = 90;
let lastPrunedAt = 0;

function jsonError(message: string, status: number): Response {
  return Response.json(
    { error: message },
    {
      status,
      headers: capacitorCorsHeaders(JSON_HEADERS),
    },
  );
}

function isBoundedInteger(value: unknown, maximum: number): value is number {
  return (
    typeof value === "number" &&
    Number.isInteger(value) &&
    value >= 0 &&
    value <= maximum
  );
}

function isBoundedDuration(value: unknown): value is number | null {
  return value === null || isBoundedInteger(value, MAX_DURATION_MS);
}

function parseReport(value: unknown): PlaybackReport | null {
  if (!value || typeof value !== "object") return null;
  const report = value as Record<string, unknown>;

  if (
    typeof report.channelId !== "string" ||
    !/^[A-Za-z0-9_-]{1,128}$/.test(report.channelId) ||
    typeof report.success !== "boolean" ||
    !isBoundedDuration(report.manifestResponseMs) ||
    !isBoundedDuration(report.firstFrameMs) ||
    (report.success && report.firstFrameMs === null) ||
    !isBoundedInteger(report.segmentLoadMsTotal, MAX_DURATION_MS * 10) ||
    !isBoundedInteger(report.segmentCount, MAX_SEGMENTS_PER_SESSION) ||
    !isBoundedInteger(report.bufferingCount, MAX_COUNTER) ||
    !isBoundedInteger(report.httpErrorCount, MAX_COUNTER) ||
    (report.segmentCount === 0 && report.segmentLoadMsTotal !== 0)
  ) {
    return null;
  }

  return {
    channelId: report.channelId,
    success: report.success,
    manifestResponseMs: report.manifestResponseMs,
    firstFrameMs: report.firstFrameMs,
    segmentLoadMsTotal: report.segmentLoadMsTotal,
    segmentCount: report.segmentCount,
    bufferingCount: report.bufferingCount,
    httpErrorCount: report.httpErrorCount,
  };
}

async function pruneOldAggregates(env: PagesFunctionContext["env"]) {
  if (Date.now() - lastPrunedAt < 24 * 60 * 60 * 1000) return;
  await env.DB.prepare(
    `DELETE FROM playback_reliability_daily
      WHERE observed_day < date('now', '-${RETENTION_DAYS} days')`,
  ).run();
  lastPrunedAt = Date.now();
}

export async function onRequestGet({
  env,
}: PagesFunctionContext): Promise<Response> {
  try {
    const { results } = await env.DB.prepare(
      `SELECT
          metrics.channel_id AS channelId,
          channels.name AS channelName,
          metrics.provider_host AS providerHost,
          SUM(metrics.attempts) AS attempts,
          SUM(metrics.successes) AS successes,
          ROUND(100.0 * SUM(metrics.successes) / SUM(metrics.attempts), 1) AS successRate,
          ROUND(
            CAST(SUM(metrics.manifest_response_ms_total) AS REAL) /
            NULLIF(SUM(metrics.manifest_response_samples), 0)
          ) AS averageManifestResponseMs,
          ROUND(
            CAST(SUM(metrics.first_frame_ms_total) AS REAL) /
            NULLIF(SUM(metrics.first_frame_samples), 0)
          ) AS averageFirstFrameMs,
          ROUND(
            CAST(SUM(metrics.segment_load_ms_total) AS REAL) /
            NULLIF(SUM(metrics.segment_samples), 0)
          ) AS averageSegmentLoadMs,
          ROUND(
            CAST(SUM(metrics.buffering_count) AS REAL) /
            NULLIF(SUM(metrics.attempts), 0),
            1
          ) AS averageBufferingCount,
          SUM(metrics.http_error_count) AS httpErrorCount,
          MAX(metrics.last_success_at) AS lastSuccessfulAt
        FROM playback_reliability_daily AS metrics
        LEFT JOIN catalog_metadata AS active
          ON active.key = 'active_catalog_id'
        LEFT JOIN channels
          ON channels.catalog_id = active.value
          AND channels.id = metrics.channel_id
        WHERE metrics.observed_day >= date('now', '-29 days')
        GROUP BY metrics.channel_id, metrics.provider_host
        ORDER BY successRate ASC, attempts DESC
        LIMIT 100`,
    ).all<ReliabilityRow>();

    return Response.json(
      { channels: results },
      { headers: capacitorCorsHeaders(JSON_HEADERS) },
    );
  } catch (error) {
    console.error("Failed to load playback reliability metrics from D1", error);
    if (
      error instanceof Error &&
      error.message.toLowerCase().includes("no such table")
    ) {
      return jsonError(
        "Playback metrics are not initialized. Run the D1 reliability migration.",
        503,
      );
    }
    return jsonError("Unable to load playback reliability metrics.", 503);
  }
}

export function onRequestOptions({
  request,
}: Pick<PagesFunctionContext, "request">): Response {
  return new Response(null, {
    status: 204,
    headers: capacitorCorsHeaders({
      "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type",
      "Access-Control-Max-Age": "86400",
    }),
  });
}

export async function onRequestPost({
  env,
  request,
}: PagesFunctionContext): Promise<Response> {
  const origin = request.headers.get("origin");
  if (
    !origin ||
    (origin !== new URL(request.url).origin &&
      !isCapacitorAndroidOrigin(origin))
  ) {
    return jsonError("Playback reports must come from this site.", 403);
  }
  if (!request.headers.get("content-type")?.includes("application/json")) {
    return jsonError("Expected an application/json report.", 415);
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return jsonError("The playback report is not valid JSON.", 400);
  }

  const report = parseReport(body);
  if (!report) return jsonError("The playback report is invalid.", 400);

  try {
    const activeCatalog = await env.DB.prepare(
      "SELECT value FROM catalog_metadata WHERE key = 'active_catalog_id'",
    ).first<{ value: string }>();
    if (!activeCatalog) {
      return jsonError("The channel catalog is not initialized.", 503);
    }

    const channel = await env.DB.prepare(
      `SELECT stream_url AS streamUrl
        FROM channels
        WHERE catalog_id = ? AND id = ?`,
    )
      .bind(activeCatalog.value, report.channelId)
      .first<{ streamUrl: string }>();
    if (!channel) return jsonError("Channel not found.", 404);

    let providerHost: string;
    try {
      const streamUrl = new URL(channel.streamUrl);
      if (streamUrl.protocol !== "http:" && streamUrl.protocol !== "https:") {
        return jsonError("Channel URL protocol is not supported.", 422);
      }
      providerHost = streamUrl.hostname.toLowerCase();
    } catch {
      return jsonError("Channel URL is invalid.", 422);
    }

    await pruneOldAggregates(env);

    const manifestSamples = report.manifestResponseMs === null ? 0 : 1;
    const firstFrameSamples = report.firstFrameMs === null ? 0 : 1;
    await env.DB.prepare(
      `INSERT INTO playback_reliability_daily (
          observed_day,
          channel_id,
          provider_host,
          attempts,
          successes,
          manifest_response_ms_total,
          manifest_response_samples,
          first_frame_ms_total,
          first_frame_samples,
          segment_load_ms_total,
          segment_samples,
          buffering_count,
          http_error_count,
          last_success_at
        )
        VALUES (
          date('now'), ?, ?, 1, ?, ?, ?, ?, ?, ?, ?, ?, ?,
          CASE WHEN ? = 1 THEN unixepoch() ELSE NULL END
        )
        ON CONFLICT (observed_day, channel_id, provider_host) DO UPDATE SET
          attempts = attempts + 1,
          successes = successes + excluded.successes,
          manifest_response_ms_total =
            manifest_response_ms_total + excluded.manifest_response_ms_total,
          manifest_response_samples =
            manifest_response_samples + excluded.manifest_response_samples,
          first_frame_ms_total =
            first_frame_ms_total + excluded.first_frame_ms_total,
          first_frame_samples =
            first_frame_samples + excluded.first_frame_samples,
          segment_load_ms_total =
            segment_load_ms_total + excluded.segment_load_ms_total,
          segment_samples = segment_samples + excluded.segment_samples,
          buffering_count = buffering_count + excluded.buffering_count,
          http_error_count = http_error_count + excluded.http_error_count,
          last_success_at = CASE
            WHEN excluded.last_success_at IS NOT NULL THEN excluded.last_success_at
            ELSE playback_reliability_daily.last_success_at
          END`,
    )
      .bind(
        report.channelId,
        providerHost,
        report.success ? 1 : 0,
        report.manifestResponseMs ?? 0,
        manifestSamples,
        report.firstFrameMs ?? 0,
        firstFrameSamples,
        report.segmentLoadMsTotal,
        report.segmentCount,
        report.bufferingCount,
        report.httpErrorCount,
        report.success ? 1 : 0,
      )
      .run();

    return new Response(null, {
      status: 204,
      headers: capacitorCorsHeaders(),
    });
  } catch (error) {
    console.error("Failed to store playback reliability metrics in D1", error);
    if (
      error instanceof Error &&
      error.message.toLowerCase().includes("no such table")
    ) {
      return jsonError(
        "Playback metrics are not initialized. Run the D1 reliability migration.",
        503,
      );
    }
    return jsonError("Unable to store playback reliability metrics.", 503);
  }
}
