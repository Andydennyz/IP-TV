import { describe, expect, it, vi } from "vitest";
import { onRequestGet, onRequestPost } from "./playback-metrics";

type Statement = {
  first<T>(): Promise<T | null>;
  all<T>(): Promise<{ results: T[] }>;
  run(): Promise<unknown>;
  bind(...values: (string | number | null)[]): Statement;
};

function makeDatabase() {
  const bindings: (string | number | null)[][] = [];
  const queries: string[] = [];
  const DB = {
    prepare: vi.fn((sql: string) => {
      queries.push(sql);
      let statement: Statement;
      statement = {
        first: async <T>() => {
          if (sql.includes("catalog_metadata")) {
            return { value: "catalog-1" } as T;
          }
          return { streamUrl: "https://provider.example/live.m3u8" } as T;
        },
        all: async <T>() => ({ results: [] as T[] }),
        run: async () => ({ success: true }),
        bind: (...values) => {
          bindings.push(values);
          return statement;
        },
      };
      return statement;
    }),
  };
  return { DB, bindings, queries };
}

describe("/api/playback-metrics", () => {
  it("rejects cross-origin reports", async () => {
    const { DB } = makeDatabase();
    const request = new Request("https://example.com/api/playback-metrics", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Origin: "https://attacker.example",
      },
      body: "{}",
    });

    const response = await onRequestPost({ env: { DB }, request });

    expect(response.status).toBe(403);
    expect(DB.prepare).not.toHaveBeenCalled();
  });

  it("stores bounded, anonymous daily aggregates using the catalog provider host", async () => {
    const { DB, bindings, queries } = makeDatabase();
    const request = new Request("https://example.com/api/playback-metrics", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Origin: "https://example.com",
      },
      body: JSON.stringify({
        channelId: "channel-1",
        success: true,
        manifestResponseMs: 1200,
        firstFrameMs: 2400,
        segmentLoadMsTotal: 3600,
        segmentCount: 3,
        bufferingCount: 1,
        httpErrorCount: 0,
      }),
    });

    const response = await onRequestPost({ env: { DB }, request });

    expect(response.status).toBe(204);
    expect(bindings).toContainEqual(["catalog-1", "channel-1"]);
    expect(bindings).toContainEqual([
      "channel-1",
      "provider.example",
      1,
      1200,
      1,
      2400,
      1,
      3600,
      3,
      1,
      0,
      1,
    ]);
    expect(bindings.flat()).not.toContain(
      "https://provider.example/live.m3u8",
    );
    expect(queries.join("\n")).toContain("provider_host");
  });

  it("rejects out-of-range data before accessing D1", async () => {
    const { DB } = makeDatabase();
    const request = new Request("https://example.com/api/playback-metrics", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Origin: "https://example.com",
      },
      body: JSON.stringify({
        channelId: "channel-1",
        success: false,
        manifestResponseMs: 900_000,
        firstFrameMs: null,
        segmentLoadMsTotal: 0,
        segmentCount: 0,
        bufferingCount: 0,
        httpErrorCount: 0,
      }),
    });

    const response = await onRequestPost({ env: { DB }, request });

    expect(response.status).toBe(400);
    expect(DB.prepare).not.toHaveBeenCalled();
  });

  it("returns aggregated channel reliability rows", async () => {
    const { DB, queries } = makeDatabase();

    const response = await onRequestGet({
      env: { DB },
      request: new Request("https://example.com/api/playback-metrics"),
    });

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ channels: [] });
    expect(queries[0]).toContain("GROUP BY metrics.channel_id, metrics.provider_host");
    expect(queries[0]).toContain("date('now', '-29 days')");
  });
});
