import { describe, expect, it } from "vitest";
import { parseM3U } from "./m3u-parser";

describe("parseM3U", () => {
  it("preserves source IDs and logos from extended channel metadata", () => {
    const channels = parseM3U(
      [
        "#EXTM3U",
        '#EXTINF:-1 tvg-id="news.us" tvg-logo="https://example.com/logo.png" group-title="News",News Channel',
        "https://example.com/live.m3u8",
      ].join("\n"),
    );

    expect(channels).toHaveLength(1);
    expect(channels[0]).toMatchObject({
      name: "News Channel",
      group: "News",
      tvgId: "news.us",
      tvgLogo: "https://example.com/logo.png",
      url: "https://example.com/live.m3u8",
    });
  });
});
