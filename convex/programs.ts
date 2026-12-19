import { mutation, query } from "./_generated/server";
import { v } from "convex/values";
import { withLogoUrl } from "./lib/channel_logo";
import { requireAdmin } from "./lib/admin";

// ─── Program schedule templates by category ───────────────────────────────────

type ProgramTemplate = {
  title: string;
  description: string;
  durationMinutes: number;
  genre: string;
};

const TEMPLATES: Record<string, ProgramTemplate[]> = {
  News: [
    { title: "Morning Briefing", description: "Start your day with today's top headlines and analysis.", durationMinutes: 60, genre: "News" },
    { title: "World Report", description: "Coverage of major international events and breaking stories.", durationMinutes: 30, genre: "News" },
    { title: "Breaking News", description: "Live coverage of developing news stories worldwide.", durationMinutes: 30, genre: "News" },
    { title: "Market Watch", description: "Financial markets, business news, and economic analysis.", durationMinutes: 30, genre: "Business" },
    { title: "Political Roundup", description: "In-depth coverage of political developments and key decisions.", durationMinutes: 60, genre: "News" },
    { title: "Evening Report", description: "Comprehensive evening news with expert commentary.", durationMinutes: 60, genre: "News" },
    { title: "Weather & Climate", description: "National and regional weather forecasts.", durationMinutes: 30, genre: "Weather" },
    { title: "Late Night Update", description: "Late night news summary and overnight stories.", durationMinutes: 30, genre: "News" },
    { title: "Tech Tonight", description: "Latest technology news and digital trends.", durationMinutes: 30, genre: "Technology" },
    { title: "Sports Roundup", description: "Today's sports results and highlights.", durationMinutes: 30, genre: "Sports" },
  ],
  Sports: [
    { title: "SportsCenter", description: "All the scores, highlights, and analysis you need.", durationMinutes: 60, genre: "Sports" },
    { title: "NFL Countdown", description: "Pre-game coverage, expert predictions and team analysis.", durationMinutes: 60, genre: "Football" },
    { title: "NBA Tonight", description: "Basketball analysis, highlights, and live coverage.", durationMinutes: 90, genre: "Basketball" },
    { title: "Premier League Highlights", description: "Goals, saves, and moments from the week's matches.", durationMinutes: 60, genre: "Soccer" },
    { title: "Tennis Open", description: "Live coverage from the grand slam tournaments.", durationMinutes: 120, genre: "Tennis" },
    { title: "Formula 1 Grand Prix", description: "Full race broadcast with pit lane action and commentary.", durationMinutes: 120, genre: "Motorsport" },
    { title: "Golf Masters", description: "Round-by-round coverage of the championship.", durationMinutes: 90, genre: "Golf" },
    { title: "Boxing Night", description: "Live championship boxing bouts and undercard fights.", durationMinutes: 90, genre: "Boxing" },
    { title: "Sports Talk", description: "Debate and discussion with sports analysts.", durationMinutes: 60, genre: "Sports" },
    { title: "Olympic Special", description: "Coverage of international athletic competition.", durationMinutes: 120, genre: "Olympics" },
  ],
  Entertainment: [
    { title: "The Tonight Show", description: "Late night comedy, celebrity interviews, and musical acts.", durationMinutes: 60, genre: "Talk" },
    { title: "Celebrity News", description: "The latest from Hollywood and pop culture.", durationMinutes: 30, genre: "Entertainment" },
    { title: "Comedy Hour", description: "Stand-up comedy specials and hilarious sketches.", durationMinutes: 60, genre: "Comedy" },
    { title: "Reality Check", description: "Reality television competition and unscripted drama.", durationMinutes: 60, genre: "Reality" },
    { title: "The Award Show", description: "Live awards ceremony with celebrity presenters.", durationMinutes: 120, genre: "Awards" },
    { title: "Late Night Chat", description: "Celebrity conversations and entertaining panel discussions.", durationMinutes: 60, genre: "Talk" },
    { title: "Variety Hour", description: "Musical performances, comedy sketches, and entertainment.", durationMinutes: 60, genre: "Variety" },
    { title: "Pop Culture Countdown", description: "Top trending moments in pop culture this week.", durationMinutes: 30, genre: "Entertainment" },
  ],
  Movies: [
    { title: "Action Blockbuster", description: "High-octane action movie event.", durationMinutes: 120, genre: "Action" },
    { title: "Classic Cinema", description: "A timeless film from the golden age of Hollywood.", durationMinutes: 90, genre: "Classic" },
    { title: "Sci-Fi Spectacular", description: "Science fiction adventure beyond imagination.", durationMinutes: 120, genre: "Sci-Fi" },
    { title: "Drama Premiere", description: "A powerful dramatic film event.", durationMinutes: 120, genre: "Drama" },
    { title: "Comedy Night", description: "Laughs guaranteed with tonight's comedy feature.", durationMinutes: 90, genre: "Comedy" },
    { title: "Thriller Night", description: "Edge-of-your-seat suspense and mystery.", durationMinutes: 120, genre: "Thriller" },
    { title: "Independent Film", description: "Award-winning independent cinema.", durationMinutes: 90, genre: "Independent" },
    { title: "Animated Feature", description: "Family-friendly animated movie event.", durationMinutes: 90, genre: "Animation" },
  ],
  Music: [
    { title: "Live Concert", description: "Full live performance from chart-topping artists.", durationMinutes: 120, genre: "Concert" },
    { title: "Top Charts", description: "This week's biggest hits and music videos.", durationMinutes: 60, genre: "Pop" },
    { title: "Retro Rewind", description: "Classic hits from the 80s, 90s, and 2000s.", durationMinutes: 60, genre: "Retro" },
    { title: "Artist Spotlight", description: "In-depth profile and performance from a featured artist.", durationMinutes: 60, genre: "Music" },
    { title: "Acoustic Sessions", description: "Intimate live acoustic performances.", durationMinutes: 60, genre: "Acoustic" },
    { title: "DJ Mix Live", description: "Live DJ set from top electronic music artists.", durationMinutes: 90, genre: "Electronic" },
    { title: "Music Festival", description: "Coverage from the biggest music festivals.", durationMinutes: 120, genre: "Festival" },
    { title: "Hip-Hop Now", description: "Latest hip-hop releases and freestyle performances.", durationMinutes: 60, genre: "Hip-Hop" },
  ],
};

const DEFAULT_TEMPLATES: ProgramTemplate[] = [
  { title: "Morning Show", description: "Start your morning with entertainment and news.", durationMinutes: 60, genre: "General" },
  { title: "Midday Magazine", description: "A mix of stories, features, and viewer favorites.", durationMinutes: 60, genre: "General" },
  { title: "Afternoon Special", description: "Special programming for afternoon viewers.", durationMinutes: 90, genre: "General" },
  { title: "Evening Feature", description: "Prime time entertainment for the whole family.", durationMinutes: 60, genre: "General" },
  { title: "Night Owl", description: "Late night programming for night owls.", durationMinutes: 60, genre: "General" },
];

// Deterministic schedule generation based on channel number + category
function generateSchedule(
  channelNumber: number,
  categoryName: string,
  windowStart: Date,
  windowEnd: Date,
): Array<{ title: string; description: string; startTime: string; endTime: string; genre: string }> {
  const templates = TEMPLATES[categoryName] ?? DEFAULT_TEMPLATES;
  const schedule: Array<{ title: string; description: string; startTime: string; endTime: string; genre: string }> = [];

  let cursor = new Date(windowStart);
  let idx = channelNumber % templates.length;

  while (cursor < windowEnd) {
    const tpl = templates[idx % templates.length];
    const endTime = new Date(cursor.getTime() + tpl.durationMinutes * 60 * 1000);
    schedule.push({
      title: tpl.title,
      description: tpl.description,
      startTime: cursor.toISOString(),
      endTime: endTime.toISOString(),
      genre: tpl.genre,
    });
    cursor = endTime;
    idx++;
  }

  return schedule;
}

// ─── Queries ──────────────────────────────────────────────────────────────────

// Returns the currently-airing and next-up programs for a single channel
export const getNowAndNext = query({
  args: { channelId: v.id("channels") },
  handler: async (ctx, args) => {
    const now = new Date().toISOString();

    // Most recent program that started before now (may still be airing)
    const current = await ctx.db
      .query("programs")
      .withIndex("by_channel_and_start", (q) =>
        q.eq("channelId", args.channelId).lt("startTime", now),
      )
      .order("desc")
      .first();

    // Next program that starts at or after now
    const next = await ctx.db
      .query("programs")
      .withIndex("by_channel_and_start", (q) =>
        q.eq("channelId", args.channelId).gte("startTime", now),
      )
      .order("asc")
      .first();

    // Only treat current as "now playing" if it hasn't ended yet
    const nowPlaying =
      current !== null && current.endTime > now ? current : null;

    return { nowPlaying, next: next ?? null };
  },
});

// Returns channel + program list for a given UTC time window (used by EPG grid)
export const getForTimeRange = query({
  args: {
    windowStart: v.string(),
    windowEnd: v.string(),
  },
  handler: async (ctx, args) => {
    const channels = await ctx.db
      .query("channels")
      .withIndex("by_number")
      .order("asc")
      .collect();

    return await Promise.all(
      channels.map(async (channel) => {
        // Programs starting within the time window
        const upcoming = await ctx.db
          .query("programs")
          .withIndex("by_channel_and_start", (q) =>
            q
              .eq("channelId", channel._id)
              .gte("startTime", args.windowStart)
              .lt("startTime", args.windowEnd),
          )
          .order("asc")
          .collect();

        // Most recent program that started before the window (may still be airing)
        const preceding = await ctx.db
          .query("programs")
          .withIndex("by_channel_and_start", (q) =>
            q.eq("channelId", channel._id).lt("startTime", args.windowStart),
          )
          .order("desc")
          .first();

        const programs =
          preceding !== null && preceding.endTime > args.windowStart
            ? [preceding, ...upcoming]
            : upcoming;

        return { channel: await withLogoUrl(ctx, channel), programs };
      }),
    );
  },
});

// ─── Seed Mutation ────────────────────────────────────────────────────────────

// One-time program seeding — idempotent, skips if programs already exist
export const seedPrograms = mutation({
  args: {},
  handler: async (ctx) => {
    await requireAdmin(ctx);
    const existing = await ctx.db.query("programs").first();
    if (existing !== null) return { seeded: false };

    const channels = await ctx.db
      .query("channels")
      .withIndex("by_number")
      .order("asc")
      .collect();

    const categories = await ctx.db
      .query("categories")
      .withIndex("by_order")
      .order("asc")
      .collect();

    const categoryMap = new Map(categories.map((c) => [c._id, c.name]));

    const now = new Date();
    // Window: 12 h ago → 12 h from now, aligned to nearest 30-min boundary
    const windowStart = new Date(now.getTime() - 12 * 60 * 60 * 1000);
    windowStart.setSeconds(0, 0);
    windowStart.setMinutes(Math.floor(windowStart.getMinutes() / 30) * 30);
    const windowEnd = new Date(now.getTime() + 12 * 60 * 60 * 1000);

    for (const channel of channels) {
      const categoryName = categoryMap.get(channel.categoryId) ?? "General";
      const schedule = generateSchedule(channel.number, categoryName, windowStart, windowEnd);

      for (const prog of schedule) {
        await ctx.db.insert("programs", {
          channelId: channel._id,
          title: prog.title,
          description: prog.description,
          startTime: prog.startTime,
          endTime: prog.endTime,
          genre: prog.genre,
        });
      }
    }

    return { seeded: true };
  },
});
