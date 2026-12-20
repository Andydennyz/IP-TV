import { internalMutation, query, mutation } from "./_generated/server";
import { withLogoUrl } from "./lib/channel_logo";
import { internal } from "./_generated/api";
import { v } from "convex/values";
import { ConvexError } from "convex/values";
import { paginationOptsValidator } from "convex/server";
import { isAdmin as checkIsAdmin, requireAdmin } from "./lib/admin";

export const isAdmin = query({
  args: {},
  returns: v.boolean(),
  handler: async (ctx) => await checkIsAdmin(ctx),
});

// Get channels paginated, sorted by channel number
export const list = query({
  args: { paginationOpts: paginationOptsValidator },
  handler: async (ctx, args) => {
    const result = await ctx.db
      .query("channels")
      .withIndex("by_number")
      .order("asc")
      .paginate(args.paginationOpts);
    return {
      ...result,
      page: await Promise.all(result.page.map((ch) => withLogoUrl(ctx, ch))),
    };
  },
});

// Get all channels sorted by channel number — limited to 500 to avoid scan limits
// Use the paginated `list` query for large datasets
export const getAll = query({
  args: {},
  handler: async (ctx) => {
    const channels = await ctx.db
      .query("channels")
      .withIndex("by_number")
      .order("asc")
      .take(500);
    return await Promise.all(channels.map((ch) => withLogoUrl(ctx, ch)));
  },
});

// Get channels filtered by category
export const getByCategory = query({
  args: { categoryId: v.id("categories") },
  handler: async (ctx, args) => {
    const channels = await ctx.db
      .query("channels")
      .withIndex("by_category", (q) => q.eq("categoryId", args.categoryId))
      .collect();
    return await Promise.all(channels.map((ch) => withLogoUrl(ctx, ch)));
  },
});

// Get a single channel by ID
export const getById = query({
  args: { id: v.id("channels") },
  handler: async (ctx, args) => {
    const channel = await ctx.db.get(args.id);
    return channel ? await withLogoUrl(ctx, channel) : null;
  },
});

// Step 1 of a logo upload: hands the client a short-lived upload URL
export const generateLogoUploadUrl = mutation({
  args: {},
  handler: async (ctx) => {
    await requireAdmin(ctx);
    return await ctx.storage.generateUploadUrl();
  },
});

// Create a new channel
export const create = mutation({
  args: {
    name: v.string(),
    categoryId: v.id("categories"),
    streamUrl: v.string(),
    logoColor: v.string(),
    description: v.string(),
    isLive: v.boolean(),
    number: v.number(),
    logoImageId: v.optional(v.id("_storage")),
  },
  handler: async (ctx, args) => {
    await requireAdmin(ctx);
    const existing = await ctx.db
      .query("channels")
      .withIndex("by_number", (q) => q.eq("number", args.number))
      .first();
    if (existing) {
      throw new ConvexError({
        message: `Channel number ${args.number} is already in use`,
        code: "CONFLICT",
      });
    }
    return await ctx.db.insert("channels", args);
  },
});

// Update an existing channel
export const update = mutation({
  args: {
    id: v.id("channels"),
    name: v.string(),
    categoryId: v.id("categories"),
    streamUrl: v.string(),
    logoColor: v.string(),
    description: v.string(),
    isLive: v.boolean(),
    number: v.number(),
    // Omit to remove the logo; the previous file is deleted if it changed
    logoImageId: v.optional(v.id("_storage")),
  },
  handler: async (ctx, args) => {
    await requireAdmin(ctx);
    const { id, ...fields } = args;
    const current = await ctx.db.get(id);
    if (!current) {
      throw new ConvexError({
        message: "Channel not found",
        code: "NOT_FOUND",
      });
    }
    const existing = await ctx.db
      .query("channels")
      .withIndex("by_number", (q) => q.eq("number", fields.number))
      .first();
    if (existing && existing._id !== id) {
      throw new ConvexError({
        message: `Channel number ${fields.number} is already in use`,
        code: "CONFLICT",
      });
    }
    await ctx.db.patch(id, fields);
    if (current.logoImageId && current.logoImageId !== fields.logoImageId) {
      await ctx.storage.delete(current.logoImageId);
    }
  },
});

// Internal: delete one batch of channels and schedule the next if needed
export const removeAllBatch = internalMutation({
  args: { deletedSoFar: v.number() },
  handler: async (ctx, args): Promise<{ deleted: number; done: boolean }> => {
    const batch = await ctx.db.query("channels").take(200);
    for (const ch of batch) {
      if (ch.logoImageId) await ctx.storage.delete(ch.logoImageId);
      await ctx.db.delete(ch._id);
    }
    const deleted = args.deletedSoFar + batch.length;
    if (batch.length === 200) {
      // More channels remain — schedule the next batch immediately
      await ctx.scheduler.runAfter(0, internal.channels.removeAllBatch, {
        deletedSoFar: deleted,
      });
    }
    return { deleted, done: batch.length < 200 };
  },
});

// Kick off a full delete-all (returns quickly; deletion continues in background)
export const removeAll = mutation({
  args: {},
  handler: async (ctx): Promise<{ started: boolean }> => {
    await requireAdmin(ctx);
    await ctx.scheduler.runAfter(0, internal.channels.removeAllBatch, {
      deletedSoFar: 0,
    });
    return { started: true };
  },
});

// Delete a channel
export const remove = mutation({
  args: { id: v.id("channels") },
  handler: async (ctx, args) => {
    await requireAdmin(ctx);
    const channel = await ctx.db.get(args.id);
    if (channel?.logoImageId) await ctx.storage.delete(channel.logoImageId);
    await ctx.db.delete(args.id);
  },
});

// Bulk-create channels, skipping duplicate stream URLs and assigning new numbers
export const bulkCreate = mutation({
  args: {
    channels: v.array(
      v.object({
        name: v.string(),
        categoryId: v.id("categories"),
        streamUrl: v.string(),
        logoColor: v.string(),
        description: v.string(),
        isLive: v.boolean(),
        number: v.optional(v.number()),
        sourceId: v.optional(v.string()),
        sourceLogoUrl: v.optional(v.string()),
      }),
    ),
  },
  returns: v.object({
    created: v.number(),
    skipped: v.number(),
    channels: v.array(
      v.object({
        _id: v.id("channels"),
        categoryId: v.id("categories"),
        name: v.string(),
        streamUrl: v.string(),
        logoColor: v.string(),
        description: v.string(),
        isLive: v.boolean(),
        number: v.number(),
        sourceId: v.optional(v.string()),
        sourceLogoUrl: v.optional(v.string()),
      }),
    ),
  }),
  handler: async (ctx, args) => {
    await requireAdmin(ctx);
    let created = 0;
    let skipped = 0;
    const channels = [];
    const lastChannel = await ctx.db
      .query("channels")
      .withIndex("by_number")
      .order("desc")
      .first();
    let nextNumber = Math.max(10000, lastChannel?.number ?? 0) + 1;

    for (const ch of args.channels) {
      const existing = await ctx.db
        .query("channels")
        .withIndex("by_stream_url", (q) => q.eq("streamUrl", ch.streamUrl))
        .first();
      if (existing) {
        skipped++;
        channels.push({
          _id: existing._id,
          categoryId: existing.categoryId,
          name: existing.name,
          streamUrl: existing.streamUrl,
          logoColor: existing.logoColor,
          description: existing.description,
          isLive: existing.isLive,
          number: existing.number,
          sourceId: existing.sourceId,
          sourceLogoUrl: existing.sourceLogoUrl,
        });
      } else {
        const number = nextNumber++;
        const _id = await ctx.db.insert("channels", { ...ch, number });
        channels.push({ _id, ...ch, number });
        created++;
      }
    }
    return { created, skipped, channels };
  },
});
