import { v } from "convex/values";
import { ConvexError } from "convex/values";
import { query, mutation } from "./_generated/server";
import type { MutationCtx, QueryCtx } from "./_generated/server";
import type { Id } from "./_generated/dataModel.d.ts";

type HistoryEntry = {
  channelId: string;
  channelName: string;
  channelNumber: number;
  logoColor: string;
  watchedAt: string;
};

const MAX_HISTORY = 20;

// Helper: get authenticated user id or throw
async function requireUserId(ctx: QueryCtx | MutationCtx): Promise<Id<"users">> {
  const identity = await ctx.auth.getUserIdentity();
  if (!identity) {
    throw new ConvexError({ message: "Not authenticated", code: "UNAUTHENTICATED" });
  }
  const user = await ctx.db
    .query("users")
    .withIndex("by_token", (q) => q.eq("tokenIdentifier", identity.tokenIdentifier))
    .unique();
  if (!user) {
    throw new ConvexError({ message: "User not found", code: "NOT_FOUND" });
  }
  return user._id;
}

export const getFavorites = query({
  args: {},
  handler: async (ctx): Promise<string[]> => {
    const userId = await requireUserId(ctx);
    const rows = await ctx.db
      .query("userFavorites")
      .withIndex("by_user", (q) => q.eq("userId", userId))
      .collect();
    return rows.map((r) => r.channelId);
  },
});

export const getHistory = query({
  args: {},
  handler: async (ctx): Promise<HistoryEntry[]> => {
    const userId = await requireUserId(ctx);
    const rows = await ctx.db
      .query("userHistory")
      .withIndex("by_user_and_time", (q) => q.eq("userId", userId))
      .order("desc")
      .take(MAX_HISTORY);
    return rows.map((r) => ({
      channelId: r.channelId,
      channelName: r.channelName,
      channelNumber: r.channelNumber,
      logoColor: r.logoColor,
      watchedAt: r.watchedAt,
    }));
  },
});

export const getPreferences = query({
  args: {},
  handler: async (ctx): Promise<string | null> => {
    const userId = await requireUserId(ctx);
    const prefs = await ctx.db
      .query("userPreferences")
      .withIndex("by_user", (q) => q.eq("userId", userId))
      .unique();
    return prefs?.lastChannelId ?? null;
  },
});

export const setFavorites = mutation({
  args: { channelIds: v.array(v.string()) },
  handler: async (ctx, args): Promise<null> => {
    const userId = await requireUserId(ctx as MutationCtx);
    // Delete existing favorites
    const existing = await ctx.db
      .query("userFavorites")
      .withIndex("by_user", (q) => q.eq("userId", userId))
      .collect();
    for (const row of existing) {
      await ctx.db.delete(row._id);
    }
    // Insert new ones
    for (const channelId of args.channelIds) {
      await ctx.db.insert("userFavorites", { userId, channelId });
    }
    return null;
  },
});

export const addToHistory = mutation({
  args: {
    channelId: v.string(),
    channelName: v.string(),
    channelNumber: v.number(),
    logoColor: v.string(),
    watchedAt: v.string(),
  },
  handler: async (ctx, args): Promise<null> => {
    const userId = await requireUserId(ctx as MutationCtx);
    // Remove existing entry for same channel
    const existing = await ctx.db
      .query("userHistory")
      .withIndex("by_user_and_time", (q) => q.eq("userId", userId))
      .collect();
    const sameChannel = existing.find((r) => r.channelId === args.channelId);
    if (sameChannel) {
      await ctx.db.delete(sameChannel._id);
    }
    // Insert new entry
    await ctx.db.insert("userHistory", { userId, ...args });
    // Trim to newest 20
    const all = await ctx.db
      .query("userHistory")
      .withIndex("by_user_and_time", (q) => q.eq("userId", userId))
      .order("desc")
      .collect();
    if (all.length > MAX_HISTORY) {
      for (const old of all.slice(MAX_HISTORY)) {
        await ctx.db.delete(old._id);
      }
    }
    return null;
  },
});

export const setLastChannel = mutation({
  args: { channelId: v.string() },
  handler: async (ctx, args): Promise<null> => {
    const userId = await requireUserId(ctx as MutationCtx);
    const prefs = await ctx.db
      .query("userPreferences")
      .withIndex("by_user", (q) => q.eq("userId", userId))
      .unique();
    if (prefs) {
      await ctx.db.patch(prefs._id, { lastChannelId: args.channelId });
    } else {
      await ctx.db.insert("userPreferences", { userId, lastChannelId: args.channelId });
    }
    return null;
  },
});

export const bulkAddHistory = mutation({
  args: {
    entries: v.array(
      v.object({
        channelId: v.string(),
        channelName: v.string(),
        channelNumber: v.number(),
        logoColor: v.string(),
        watchedAt: v.string(),
      })
    ),
  },
  handler: async (ctx, args): Promise<null> => {
    const userId = await requireUserId(ctx as MutationCtx);
    // Remove existing entries for channels in the batch
    const channelIds = new Set(args.entries.map((e) => e.channelId));
    const existing = await ctx.db
      .query("userHistory")
      .withIndex("by_user_and_time", (q) => q.eq("userId", userId))
      .collect();
    for (const row of existing) {
      if (channelIds.has(row.channelId)) {
        await ctx.db.delete(row._id);
      }
    }
    // Insert all new entries
    for (const entry of args.entries) {
      await ctx.db.insert("userHistory", { userId, ...entry });
    }
    // Trim to newest 20
    const all = await ctx.db
      .query("userHistory")
      .withIndex("by_user_and_time", (q) => q.eq("userId", userId))
      .order("desc")
      .collect();
    if (all.length > MAX_HISTORY) {
      for (const old of all.slice(MAX_HISTORY)) {
        await ctx.db.delete(old._id);
      }
    }
    return null;
  },
});
