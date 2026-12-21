import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";
import { episodeLanguage, scriptTurn } from "./podcast";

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

  // At most one episode per article and language.
  episodes: defineTable({
    articleId: v.id("articles"),
    language: episodeLanguage,
    status: v.union(
      v.literal("writing"),
      v.literal("recording"),
      v.literal("ready"),
      v.literal("failed"),
    ),
    title: v.optional(v.string()),
    turns: v.optional(v.array(scriptTurn)),
    audioId: v.optional(v.id("_storage")),
    durationSeconds: v.optional(v.number()),
    // When each turn begins in the audio, in seconds, for a synced transcript.
    turnStarts: v.optional(v.array(v.number())),
    error: v.optional(v.string()),
  }).index("by_article_and_language", ["articleId", "language"]),

  // One recorded turn. Deleted once the clips are joined into the episode.
  episodeClips: defineTable({
    episodeId: v.id("episodes"),
    turnIndex: v.number(),
    audioId: v.id("_storage"),
  }).index("by_episode_and_turn", ["episodeId", "turnIndex"]),
});
