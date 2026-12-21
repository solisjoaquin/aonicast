import { v } from "convex/values";
import { internalMutation, query } from "./_generated/server";
import schema from "./schema";

/** Takes the id as plain text because it comes from the page's address. */
export const get = query({
  args: { articleId: v.string() },
  returns: v.union(
    v.null(),
    v.object({
      article: schema.tables.articles.validator.extend({
        _id: v.id("articles"),
        _creationTime: v.number(),
      }),
      // Null until an episode has made the app read the page.
      markdown: v.union(v.string(), v.null()),
    }),
  ),
  handler: async (ctx, args) => {
    const articleId = ctx.db.normalizeId("articles", args.articleId);
    if (articleId === null) return null;
    const article = await ctx.db.get("articles", articleId);
    if (article === null) return null;
    const body = await ctx.db
      .query("articleBodies")
      .withIndex("by_article", (q) => q.eq("articleId", articleId))
      .unique();
    return { article, markdown: body?.markdown ?? null };
  },
});

export const saveText = internalMutation({
  args: {
    articleId: v.id("articles"),
    title: v.string(),
    author: v.optional(v.string()),
    language: v.optional(v.string()),
    wordCount: v.number(),
    markdown: v.string(),
  },
  returns: v.null(),
  handler: async (ctx, { articleId, markdown, ...details }) => {
    // Episodes in two languages can read the same article at once.
    const existing = await ctx.db
      .query("articleBodies")
      .withIndex("by_article", (q) => q.eq("articleId", articleId))
      .unique();
    if (existing !== null) return null;
    await ctx.db.patch("articles", articleId, details);
    await ctx.db.insert("articleBodies", { articleId, markdown });
    return null;
  },
});
