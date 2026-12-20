import { describe, expect, it, vi } from "vitest";
import { onRequestGet } from "./channels";

type Statement = {
  first<T>(): Promise<T | null>;
  all<T>(): Promise<{ results: T[] }>;
  bind(...values: (string | number)[]): Statement;
};

function makeStatement(firstValue: unknown, rows: unknown[] = []): Statement {
  let statement: Statement;
  statement = {
    first: async <T>() => firstValue as T | null,
    all: async <T>() => ({ results: rows as T[] }),
    bind: () => statement,
  };
  return statement;
}

describe("GET /api/channels", () => {
  it("returns the active catalog and enables short-lived caching", async () => {
    const channel = {
      id: "channel-1",
      categoryId: "category-1",
      name: "News",
      streamUrl: "https://example.com/news.m3u8",
      logoColor: "bg-blue-500",
      description: "News",
      isLive: 1,
      number: 10001,
      sourceId: "news.example",
      logoUrl: null,
    };
    const metadata = makeStatement({ value: "catalog-1" });
    const catalog = makeStatement(null, [channel]);
    const bind = vi.spyOn(catalog, "bind");
    const DB = {
      prepare: vi.fn((sql: string) =>
        sql.includes("catalog_metadata") ? metadata : catalog,
      ),
    };

    const response = await onRequestGet({ env: { DB } });

    expect(response.status).toBe(200);
    expect(response.headers.get("Cache-Control")).toContain("max-age=300");
    expect(await response.json()).toEqual({ channels: [channel] });
    expect(bind).toHaveBeenCalledWith("catalog-1");
  });

  it("reports an uninitialized catalog without querying channel rows", async () => {
    const metadata = makeStatement(null);
    const DB = { prepare: vi.fn(() => metadata) };

    const response = await onRequestGet({ env: { DB } });

    expect(response.status).toBe(503);
    expect(await response.json()).toEqual({
      error: "The D1 channel catalog has not been imported yet.",
    });
    expect(DB.prepare).toHaveBeenCalledTimes(1);
  });

  it("explains when the D1 schema migration has not been applied", async () => {
    const DB = {
      prepare: vi.fn(() => {
        throw new Error("no such table: catalog_metadata");
      }),
    };

    const response = await onRequestGet({ env: { DB } });

    expect(response.status).toBe(503);
    expect(await response.json()).toEqual({
      error:
        "The D1 catalog schema is missing. Run the D1 migration against the database bound as DB, then import the channel catalog.",
    });
  });

  it("allows the bundled Android app to read the catalog", async () => {
    const metadata = makeStatement({ value: "catalog-1" });
    const catalog = makeStatement(null, []);
    const DB = {
      prepare: vi.fn((sql: string) =>
        sql.includes("catalog_metadata") ? metadata : catalog,
      ),
    };

    const response = await onRequestGet({ env: { DB } });

    expect(response.status).toBe(200);
    expect(response.headers.get("Access-Control-Allow-Origin")).toBe(
      "https://localhost",
    );
    expect(await response.json()).toEqual({ channels: [] });
  });
});
