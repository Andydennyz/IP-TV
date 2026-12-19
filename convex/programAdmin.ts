import { mutation, query } from "./_generated/server";
import type { MutationCtx } from "./_generated/server";
import type { Id } from "./_generated/dataModel.d.ts";
import { ConvexError, v } from "convex/values";
import { paginationOptsValidator } from "convex/server";
import { MAX_PROGRAM_MS, normalizeProgramFields, type ProgramFields } from "./lib/program_rules";

// Admin-side management of EPG programs (list, create, edit, delete)

const programFields = {
  channelId: v.id("channels"),
  title: v.string(),
  description: v.string(),
  genre: v.string(),
  startTime: v.string(),
  endTime: v.string(),
};

async function requireSignedIn(ctx: MutationCtx) {
  const identity = await ctx.auth.getUserIdentity();
  if (!identity) {
    throw new ConvexError({ message: "Sign in to manage programs", code: "UNAUTHENTICATED" });
  }
}

// Rejects a time slot that overlaps another program on the same channel
async function assertNoOverlap(
  ctx: MutationCtx,
  channelId: Id<"channels">,
  fields: ProgramFields,
  ignoreId?: Id<"programs">,
) {
  // Any overlapping program must start within MAX_PROGRAM_MS before our start
  const lookback = new Date(Date.parse(fields.startTime) - MAX_PROGRAM_MS).toISOString();
  const candidates = await ctx.db
    .query("programs")
    .withIndex("by_channel_and_start", (q) =>
      q.eq("channelId", channelId).gte("startTime", lookback).lt("startTime", fields.endTime),
    )
    .take(500);
  const clash = candidates.find(
    (p) => p._id !== ignoreId && p.endTime > fields.startTime,
  );
  if (clash) {
    throw new ConvexError({
      message: `Overlaps with "${clash.title}" on this channel`,
      code: "CONFLICT",
    });
  }
}

async function validate(
  ctx: MutationCtx,
  args: ProgramFields & { channelId: Id<"channels"> },
  ignoreId?: Id<"programs">,
) {
  const channel = await ctx.db.get("channels", args.channelId);
  if (!channel) throw new ConvexError({ message: "Channel not found", code: "NOT_FOUND" });
  const fields = normalizeProgramFields(args);
  await assertNoOverlap(ctx, args.channelId, fields, ignoreId);
  return fields;
}

// Programs still airing or upcoming at `now`, sorted by start time, optionally for one channel
export const list = query({
  args: {
    paginationOpts: paginationOptsValidator,
    now: v.string(),
    channelId: v.optional(v.id("channels")),
  },
  handler: async (ctx, args) => {
    const lookback = new Date(Date.parse(args.now) - MAX_PROGRAM_MS).toISOString();
    const channelId = args.channelId;
    const base = channelId
      ? ctx.db
          .query("programs")
          .withIndex("by_channel_and_start", (q) =>
            q.eq("channelId", channelId).gte("startTime", lookback),
          )
      : ctx.db.query("programs").withIndex("by_start", (q) => q.gte("startTime", lookback));

    // Filter before paginating so pages never silently drop rows
    const result = await base
      .filter((q) => q.gt(q.field("endTime"), args.now))
      .order("asc")
      .paginate(args.paginationOpts);

    const channelIds = [...new Set(result.page.map((p) => p.channelId))];
    const channels = await Promise.all(channelIds.map((id) => ctx.db.get("channels", id)));
    const channelById = new Map(channels.flatMap((c) => (c ? [[c._id, c] as const] : [])));

    return {
      ...result,
      page: result.page.map((p) => {
        const ch = channelById.get(p.channelId);
        return {
          ...p,
          channelName: ch?.name ?? null,
          channelNumber: ch?.number ?? null,
          logoColor: ch?.logoColor ?? null,
        };
      }),
    };
  },
});

export const create = mutation({
  args: programFields,
  handler: async (ctx, args) => {
    await requireSignedIn(ctx);
    const fields = await validate(ctx, args);
    return await ctx.db.insert("programs", { channelId: args.channelId, ...fields });
  },
});

export const update = mutation({
  args: { id: v.id("programs"), ...programFields },
  handler: async (ctx, args) => {
    await requireSignedIn(ctx);
    const { id, ...rest } = args;
    const existing = await ctx.db.get("programs", id);
    if (!existing) throw new ConvexError({ message: "Program not found", code: "NOT_FOUND" });
    const fields = await validate(ctx, rest, id);
    await ctx.db.patch("programs", id, { channelId: rest.channelId, ...fields });
    return null;
  },
});

export const remove = mutation({
  args: { id: v.id("programs") },
  handler: async (ctx, args) => {
    await requireSignedIn(ctx);
    const existing = await ctx.db.get("programs", args.id);
    if (!existing) throw new ConvexError({ message: "Program not found", code: "NOT_FOUND" });
    await ctx.db.delete("programs", args.id);
    return null;
  },
});
