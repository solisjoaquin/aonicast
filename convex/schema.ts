import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";

export const articleStatus = v.union(
  v.literal("importing"),
  v.literal("ready"),
  v.literal("failed"),
);

export default defineSchema({
  articles: defineTable({
    url: v.string(),
    status: articleStatus,
    // Identifies the current import attempt, so a late result is ignored.
    startedAt: v.number(),
    title: v.optional(v.string()),
    author: v.optional(v.string()),
    language: v.optional(v.string()),
    wordCount: v.optional(v.number()),
    error: v.optional(v.string()),
  }).index("by_url", ["url"]),

  // Kept apart from `articles` so listing never reads full article text.
  articleBodies: defineTable({
    articleId: v.id("articles"),
    markdown: v.string(),
  }).index("by_article", ["articleId"]),
});
