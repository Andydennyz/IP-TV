import { describe, expect, it } from "vitest";
import {
  isD1CatalogChannel,
  mapD1CatalogChannels,
  parseD1CatalogResponse,
} from "./channel-catalog.ts";

const row = {
  id: "channel-1",
  categoryId: "category-1",
  name: "Kenya News",
  streamUrl: "https://example.com/news.m3u8",
  logoColor: "bg-green-500",
  description: "News",
  isLive: 1,
  number: 12501,
  sourceId: null,
  logoUrl: null,
};

describe("D1 channel catalog", () => {
  it("validates and maps API rows to the app channel shape", () => {
    expect(isD1CatalogChannel(row)).toBe(true);
    expect(parseD1CatalogResponse({ channels: [row] })).toEqual([row]);
    expect(mapD1CatalogChannels([row])).toEqual([
      {
        _id: "channel-1",
        categoryId: "category-1",
        name: "Kenya News",
        streamUrl: "https://example.com/news.m3u8",
        logoColor: "bg-green-500",
        description: "News",
        isLive: true,
        number: 12501,
        sourceId: undefined,
        sourceLogoUrl: undefined,
        logoUrl: null,
      },
    ]);
  });

  it("rejects malformed or empty catalog responses", () => {
    expect(() => parseD1CatalogResponse({ channels: [] })).toThrow(
      "invalid or empty",
    );
    expect(() =>
      parseD1CatalogResponse({ channels: [{ ...row, isLive: 2 }] }),
    ).toThrow("invalid or empty");
  });
});
