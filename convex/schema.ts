import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";
import { episodeLanguage, scriptTurn } from "./podcast";

export const post = v.object({ url: v.string(), title: v.string() });

export default defineSchema({
  blogs: defineTable({
    // The site without "www", plus the owner on sites that host many blogs.
    key: v.string(),
    url: v.string(),
    status: v.union(
      v.literal("finding"),
      v.literal("ready"),
      v.literal("failed"),
    ),
    // Identifies the current search, so a late result is ignored.
    startedAt: v.number(),
    error: v.optional(v.string()),
  }).index("by_key", ["key"]),

  // The posts found on a blog, to choose from.
  blogPosts: defineTable({
    blogId: v.id("blogs"),
    posts: v.array(post),
  }).index("by_blog", ["blogId"]),

  articles: defineTable({
    url: v.string(),
    title: v.optional(v.string()),
    author: v.optional(v.string()),
    language: v.optional(v.string()),
    wordCount: v.optional(v.number()),

    // Only on articles from the first version, which imported them one by one.
    status: v.optional(v.string()),
    startedAt: v.optional(v.number()),
    error: v.optional(v.string()),
  }).index("by_url", ["url"]),

  // Kept apart from `articles` so listing episodes never reads full texts.
  articleBodies: defineTable({
    articleId: v.id("articles"),
    markdown: v.string(),
  }).index("by_article", ["articleId"]),

  // At most one episode per article and language.
  episodes: defineTable({
    articleId: v.id("articles"),
    // Missing on episodes from before blogs existed.
    blogId: v.optional(v.id("blogs")),
    language: episodeLanguage,
    status: v.union(
      v.literal("reading"),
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
  })
    .index("by_article_and_language", ["articleId", "language"])
    .index("by_blog", ["blogId"])
    .index("by_status", ["status"]),

  // One recorded turn. Deleted once the clips are joined into the episode.
  episodeClips: defineTable({
    episodeId: v.id("episodes"),
    turnIndex: v.number(),
    audioId: v.id("_storage"),
  }).index("by_episode_and_turn", ["episodeId", "turnIndex"]),
});
