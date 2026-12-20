import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";

export default defineSchema({
  users: defineTable({
    tokenIdentifier: v.string(),
    name: v.optional(v.string()),
    email: v.optional(v.string()),
  }).index("by_token", ["tokenIdentifier"]),

  categories: defineTable({
    name: v.string(),
    icon: v.string(),
    order: v.number(),
  }).index("by_order", ["order"]),

  channels: defineTable({
    name: v.string(),
    categoryId: v.id("categories"),
    streamUrl: v.string(),
    logoColor: v.string(),
    description: v.string(),
    isLive: v.boolean(),
    number: v.number(),
    sourceId: v.optional(v.string()),
    sourceLogoUrl: v.optional(v.string()),
    // Optional uploaded logo; the color badge is used when absent
    logoImageId: v.optional(v.id("_storage")),
  })
    .index("by_category", ["categoryId"])
    .index("by_number", ["number"])
    .index("by_stream_url", ["streamUrl"])
    .searchIndex("search_name", { searchField: "name" }),

  userFavorites: defineTable({
    userId: v.id("users"),
    channelId: v.string(),
  }).index("by_user", ["userId"]),

  userHistory: defineTable({
    userId: v.id("users"),
    channelId: v.string(),
    channelName: v.string(),
    channelNumber: v.number(),
    logoColor: v.string(),
    watchedAt: v.string(), // ISO 8601 UTC
  }).index("by_user_and_time", ["userId", "watchedAt"]),

  userPreferences: defineTable({
    userId: v.id("users"),
    lastChannelId: v.optional(v.string()),
  }).index("by_user", ["userId"]),

  programs: defineTable({
    channelId: v.id("channels"),
    title: v.string(),
    description: v.string(),
    startTime: v.string(), // ISO 8601 UTC
    endTime: v.string(), // ISO 8601 UTC
    genre: v.string(),
  })
    .index("by_channel", ["channelId"])
    .index("by_channel_and_start", ["channelId", "startTime"])
    .index("by_start", ["startTime"])
    .searchIndex("search_title", { searchField: "title" }),
});
