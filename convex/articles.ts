import { HOUR, MINUTE, RateLimiter } from "@convex-dev/rate-limiter";
import { ConvexError, v } from "convex/values";
import { components, internal } from "./_generated/api";
import { internalMutation, mutation, query } from "./_generated/server";
import { normalizeArticleUrl } from "./articleText";
import schema from "./schema";

const STALE_IMPORT_MS = 3 * MINUTE;

const articleDoc = schema.tables.articles.validator.extend({
  _id: v.id("articles"),
  _creationTime: v.number(),
});

// Each import spends Firecrawl credits and there is no sign-in yet, so the
// limits are shared by everyone using the deployment.
const rateLimiter = new RateLimiter(components.rateLimiter, {
  importArticle: {
    kind: "token bucket",
    rate: 10,
    period: MINUTE,
    capacity: 5,
  },
  importArticleDaily: { kind: "fixed window", rate: 100, period: 24 * HOUR },
});

export const list = query({
  args: {},
  returns: v.array(articleDoc),
  handler: async (ctx) => {
    return await ctx.db.query("articles").order("desc").take(50);
  },
});

/** Takes the id as plain text because it comes from the page's address. */
export const get = query({
  args: { articleId: v.string() },
  returns: v.union(
    v.null(),
    v.object({
      article: articleDoc,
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

/** Imports a URL, or returns the article if that URL is already here. */
export const importFromUrl = mutation({
  args: { url: v.string() },
  returns: v.id("articles"),
  handler: async (ctx, args) => {
    const url = normalizeArticleUrl(args.url);
    if (url === null) {
      throw new ConvexError(
        "Enter the full address of a blog post, like https://example.com/post.",
      );
    }

    const now = Date.now();
    const existing = await ctx.db
      .query("articles")
      .withIndex("by_url", (q) => q.eq("url", url))
      .unique();
    if (existing !== null) {
      const inProgress =
        existing.status === "importing" &&
        now - existing.startedAt < STALE_IMPORT_MS;
      if (existing.status === "ready" || inProgress) return existing._id;
    }

    const { ok, retryAfter } = await rateLimiter.limit(ctx, "importArticle");
    if (!ok) {
      const seconds = Math.ceil(retryAfter / 1000);
      throw new ConvexError(`Too many imports. Try again in ${seconds}s.`);
    }
    const daily = await rateLimiter.limit(ctx, "importArticleDaily");
    if (!daily.ok) {
      throw new ConvexError(
        "Today's import limit is used up. Try again later.",
      );
    }

    let articleId = existing?._id;
    if (articleId === undefined) {
      articleId = await ctx.db.insert("articles", {
        url,
        status: "importing",
        startedAt: now,
      });
    } else {
      await ctx.db.patch("articles", articleId, {
        status: "importing",
        startedAt: now,
        error: undefined,
      });
    }
    await ctx.scheduler.runAfter(0, internal.firecrawl.scrapeArticle, {
      articleId,
      url,
      startedAt: now,
    });
    return articleId;
  },
});

export const saveImported = internalMutation({
  args: {
    articleId: v.id("articles"),
    startedAt: v.number(),
    title: v.string(),
    author: v.optional(v.string()),
    language: v.optional(v.string()),
    wordCount: v.number(),
    markdown: v.string(),
  },
  returns: v.null(),
  handler: async (ctx, { articleId, startedAt, markdown, ...details }) => {
    const article = await ctx.db.get("articles", articleId);
    if (article?.status !== "importing" || article.startedAt !== startedAt) {
      return null;
    }
    await ctx.db.patch("articles", articleId, { status: "ready", ...details });
    await ctx.db.insert("articleBodies", { articleId, markdown });
    return null;
  },
});

export const markFailed = internalMutation({
  args: {
    articleId: v.id("articles"),
    startedAt: v.number(),
    error: v.string(),
  },
  returns: v.null(),
  handler: async (ctx, { articleId, startedAt, error }) => {
    const article = await ctx.db.get("articles", articleId);
    if (article?.status !== "importing" || article.startedAt !== startedAt) {
      return null;
    }
    await ctx.db.patch("articles", articleId, { status: "failed", error });
    return null;
  },
});
