import { query } from "./_generated/server";
import { v } from "convex/values";
import type { Doc } from "./_generated/dataModel.d.ts";
import { withLogoUrl } from "./lib/channel_logo";

const MAX_QUERY = 100;
const CHANNEL_LIMIT = 8;
const PROGRAM_LIMIT = 10;
// Programs repeat across days, so read a wider pool before ranking by airtime
const PROGRAM_POOL = 60;

type AirStatus = "live" | "upcoming" | "aired";

function airStatus(p: Doc<"programs">, now: string): AirStatus {
  if (p.startTime <= now && p.endTime > now) return "live";
  return p.startTime > now ? "upcoming" : "aired";
}

const STATUS_RANK: Record<AirStatus, number> = { live: 0, upcoming: 1, aired: 2 };

// Live first, then soonest upcoming, then most recently aired
function compareByAirtime(
  a: { status: AirStatus; startTime: string },
  b: { status: AirStatus; startTime: string },
): number {
  const rank = STATUS_RANK[a.status] - STATUS_RANK[b.status];
  if (rank !== 0) return rank;
  return a.status === "aired"
    ? b.startTime.localeCompare(a.startTime)
    : a.startTime.localeCompare(b.startTime);
}

// Public: searches channel names and program titles in one round trip
export const global = query({
  args: { query: v.string(), now: v.string() },
  handler: async (ctx, args) => {
    const text = args.query.trim().slice(0, MAX_QUERY);
    if (!text) return { channels: [], programs: [] };

    const [channelHits, programHits] = await Promise.all([
      ctx.db
        .query("channels")
        .withSearchIndex("search_name", (q) => q.search("name", text))
        .take(CHANNEL_LIMIT),
      ctx.db
        .query("programs")
        .withSearchIndex("search_title", (q) => q.search("title", text))
        .take(PROGRAM_POOL),
    ]);

    const ranked = programHits
      .map((p) => ({ ...p, status: airStatus(p, args.now) }))
      .sort(compareByAirtime)
      .slice(0, PROGRAM_LIMIT);

    // Batch-load each referenced channel once
    const channelIds = [...new Set(ranked.map((p) => p.channelId))];
    const docs = await Promise.all(channelIds.map((id) => ctx.db.get("channels", id)));
    const withLogos = await Promise.all(
      docs.flatMap((d) => (d ? [withLogoUrl(ctx, d)] : [])),
    );
    const channelById = new Map(withLogos.map((c) => [c._id, c]));

    return {
      channels: await Promise.all(channelHits.map((c) => withLogoUrl(ctx, c))),
      programs: ranked.flatMap((p) => {
        const channel = channelById.get(p.channelId);
        return channel ? [{ ...p, channel }] : [];
      }),
    };
  },
});
