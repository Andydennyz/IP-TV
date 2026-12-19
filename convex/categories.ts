import { query, mutation } from "./_generated/server";
import { v, ConvexError } from "convex/values";
import { requireAdmin } from "./lib/admin";

export const getAll = query({
  args: {},
  handler: async (ctx) => {
    return await ctx.db
      .query("categories")
      .withIndex("by_order")
      .order("asc")
      .collect();
  },
});

export const create = mutation({
  args: { name: v.string(), icon: v.string() },
  handler: async (ctx, args) => {
    await requireAdmin(ctx);
    const name = args.name.trim();
    if (!name) throw new ConvexError({ message: "Name is required", code: "BAD_REQUEST" });
    const all = await ctx.db.query("categories").collect();
    const exists = all.find((c) => c.name.toLowerCase() === name.toLowerCase());
    if (exists) throw new ConvexError({ message: "A category with that name already exists", code: "CONFLICT" });
    const maxOrder = all.reduce((m, c) => Math.max(m, c.order), 0);
    return await ctx.db.insert("categories", { name, icon: args.icon, order: maxOrder + 1 });
  },
});

export const update = mutation({
  args: { id: v.id("categories"), name: v.string(), icon: v.string() },
  handler: async (ctx, args) => {
    await requireAdmin(ctx);
    const name = args.name.trim();
    if (!name) throw new ConvexError({ message: "Name is required", code: "BAD_REQUEST" });
    const all = await ctx.db.query("categories").collect();
    const conflict = all.find(
      (c) => c._id !== args.id && c.name.toLowerCase() === name.toLowerCase()
    );
    if (conflict) throw new ConvexError({ message: "A category with that name already exists", code: "CONFLICT" });
    await ctx.db.patch(args.id, { name, icon: args.icon });
  },
});

export const remove = mutation({
  args: { id: v.id("categories") },
  handler: async (ctx, args) => {
    await requireAdmin(ctx);
    // Prevent deleting if channels are assigned
    const channels = await ctx.db
      .query("channels")
      .withIndex("by_category", (q) => q.eq("categoryId", args.id))
      .first();
    if (channels) {
      throw new ConvexError({
        message: "Cannot delete a category that has channels assigned to it.",
        code: "CONFLICT",
      });
    }
    await ctx.db.delete(args.id);
  },
});

export const reorder = mutation({
  args: { ids: v.array(v.id("categories")) },
  handler: async (ctx, args) => {
    await requireAdmin(ctx);
    await Promise.all(
      args.ids.map((id, index) => ctx.db.patch(id, { order: index + 1 }))
    );
  },
});

// Find a category by name (case-insensitive) or create it
export const findOrCreate = mutation({
  args: { name: v.string(), icon: v.string() },
  handler: async (ctx, args) => {
    await requireAdmin(ctx);
    const all = await ctx.db.query("categories").collect();
    const existing = all.find(
      (c) => c.name.toLowerCase() === args.name.toLowerCase()
    );
    if (existing) return existing._id;
    // Determine next order value
    const maxOrder = all.reduce((m, c) => Math.max(m, c.order), 0);
    return await ctx.db.insert("categories", {
      name: args.name,
      icon: args.icon,
      order: maxOrder + 1,
    });
  },
});
