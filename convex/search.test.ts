import { convexTest } from "convex-test";
import { describe, expect, it } from "vitest";
import { api } from "./_generated/api";
import schema from "./schema";
import { modules } from "./test.setup";

const NOW = "2026-11-24T18:30:00.000Z";

async function setup() {
  const t = convexTest(schema, modules);
  await t.run(async (ctx) => {
    const categoryId = await ctx.db.insert("categories", { name: "News", icon: "N", order: 0 });
    const channelId = await ctx.db.insert("channels", {
      name: "Morning News Network",
      categoryId,
      streamUrl: "https://example.com/s.m3u8",
      logoColor: "bg-cyan-500",
      description: "",
      isLive: true,
      number: 1,
    });
    const slots: Array<[string, string]> = [
      ["2026-11-24T10:00:00.000Z", "2026-11-24T11:00:00.000Z"], // aired earlier
      ["2026-11-24T06:00:00.000Z", "2026-11-24T07:00:00.000Z"], // aired earliest
      ["2026-11-25T09:00:00.000Z", "2026-11-25T10:00:00.000Z"], // upcoming later
      ["2026-11-24T20:00:00.000Z", "2026-11-24T21:00:00.000Z"], // upcoming soonest
      ["2026-11-24T18:00:00.000Z", "2026-11-24T19:00:00.000Z"], // live
    ];
    for (const [startTime, endTime] of slots) {
      await ctx.db.insert("programs", {
        channelId,
        title: "News Hour",
        description: "",
        genre: "News",
        startTime,
        endTime,
      });
    }
  });
  return t;
}

describe("search.global", () => {
  it("returns nothing for a blank query", async () => {
    const t = await setup();
    const res = await t.query(api.search.global, { query: "   ", now: NOW });
    expect(res).toEqual({ channels: [], programs: [] });
  });

  it("finds channels and ranks programs live, then upcoming, then aired", async () => {
    const t = await setup();
    const res = await t.query(api.search.global, { query: "news", now: NOW });
    expect(res.channels.map((c) => c.name)).toEqual(["Morning News Network"]);
    expect(res.programs.map((p) => [p.status, p.startTime])).toEqual([
      ["live", "2026-11-24T18:00:00.000Z"],
      ["upcoming", "2026-11-24T20:00:00.000Z"],
      ["upcoming", "2026-11-25T09:00:00.000Z"],
      ["aired", "2026-11-24T10:00:00.000Z"],
      ["aired", "2026-11-24T06:00:00.000Z"],
    ]);
    expect(res.programs[0].channel.name).toBe("Morning News Network");
  });
});
