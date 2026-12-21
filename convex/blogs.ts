import { HOUR, MINUTE, RateLimiter } from "@convex-dev/rate-limiter";
import { ConvexError, v } from "convex/values";
import { components, internal } from "./_generated/api";
import { internalMutation, mutation, query } from "./_generated/server";
import { normalizeArticleUrl } from "./articleText";
import { isOnBlog, toBlog } from "./blogPosts";
import {
  countBlogEpisodes,
  createEpisodes,
  summarizeBlogEpisodes,
  vEpisodeSummary,
} from "./episodes";
import { BLOG_EPISODE_LIMIT, episodeLanguage } from "./podcast";
import schema, { post } from "./schema";

const STALE_SEARCH_MS = 2 * MINUTE;
const FRESH_LIST_MS = 24 * HOUR;

// Each search spends a Firecrawl credit and there is no sign-in, so the limits
// are shared by everyone using the deployment.
const rateLimiter = new RateLimiter(components.rateLimiter, {
  findPosts: { kind: "token bucket", rate: 10, period: MINUTE, capacity: 5 },
  findPostsDaily: { kind: "fixed window", rate: 150, period: 24 * HOUR },
});

/** Looks for the posts of a blog, unless a recent list is already here. */
export const find = mutation({
  args: { address: v.string() },
  returns: v.id("blogs"),
  handler: async (ctx, { address }) => {
    const blog = toBlog(address);
    if (blog === null) {
      throw new ConvexError(
        "Enter the address of your blog, like example.com/blog.",
      );
    }
    const now = Date.now();
    const existing = await ctx.db
      .query("blogs")
      .withIndex("by_key", (q) => q.eq("key", blog.key))
      .unique();
    if (existing !== null) {
      const age = now - existing.startedAt;
      const canReuse =
        (existing.status === "ready" && age < FRESH_LIST_MS) ||
        (existing.status === "finding" && age < STALE_SEARCH_MS);
      if (canReuse) return existing._id;
    }

    const { ok, retryAfter } = await rateLimiter.limit(ctx, "findPosts");
    if (!ok) {
      const seconds = Math.ceil(retryAfter / 1000);
      throw new ConvexError(`Too many searches. Try again in ${seconds}s.`);
    }
    if (!(await rateLimiter.limit(ctx, "findPostsDaily")).ok) {
      throw new ConvexError("Today's search limit is used up. Try tomorrow.");
    }

    const search = { status: "finding" as const, startedAt: now };
    let blogId = existing?._id;
    if (blogId === undefined) {
      blogId = await ctx.db.insert("blogs", { ...blog, ...search });
    } else {
      await ctx.db.patch("blogs", blogId, { ...search, error: undefined });
    }
    await ctx.scheduler.runAfter(0, internal.firecrawl.findPosts, {
      blogId,
      ...blog,
      startedAt: now,
    });
    return blogId;
  },
});

/** Takes the id as plain text because it comes from the page's address. */
export const get = query({
  args: { blogId: v.string() },
  returns: v.union(
    v.null(),
    v.object({
      blog: schema.tables.blogs.validator.extend({
        _id: v.id("blogs"),
        _creationTime: v.number(),
      }),
      episodesLeft: v.number(),
      episodes: v.array(vEpisodeSummary),
    }),
  ),
  handler: async (ctx, args) => {
    const blogId = ctx.db.normalizeId("blogs", args.blogId);
    if (blogId === null) return null;
    const blog = await ctx.db.get("blogs", blogId);
    if (blog === null) return null;
    return {
      blog,
      episodesLeft: BLOG_EPISODE_LIMIT - (await countBlogEpisodes(ctx, blogId)),
      episodes: await summarizeBlogEpisodes(ctx, blogId),
    };
  },
});

/** Apart from `get`, so progress updates don't send the whole list again. */
export const listPosts = query({
  args: { blogId: v.id("blogs") },
  returns: v.array(post),
  handler: async (ctx, { blogId }) => {
    const list = await ctx.db
      .query("blogPosts")
      .withIndex("by_blog", (q) => q.eq("blogId", blogId))
      .unique();
    return list?.posts ?? [];
  },
});

/** Starts an episode for each chosen post. */
export const makeEpisodes = mutation({
  args: {
    blogId: v.id("blogs"),
    urls: v.array(v.string()),
    language: episodeLanguage,
  },
  returns: v.null(),
  handler: async (ctx, { blogId, urls, language }) => {
    const blog = await ctx.db.get("blogs", blogId);
    if (blog === null) throw new ConvexError("This blog no longer exists.");
    if (urls.length === 0 || urls.length > BLOG_EPISODE_LIMIT) {
      throw new ConvexError(`Pick 1 to ${BLOG_EPISODE_LIMIT} posts.`);
    }
    const list = await ctx.db
      .query("blogPosts")
      .withIndex("by_blog", (q) => q.eq("blogId", blogId))
      .unique();

    const articles = [];
    for (const address of new Set(urls)) {
      const url = normalizeArticleUrl(address);
      if (url === null || !isOnBlog(url, blog.key)) {
        throw new ConvexError(`${address} isn't a page of ${blog.key}.`);
      }
      const existing = await ctx.db
        .query("articles")
        .withIndex("by_url", (q) => q.eq("url", url))
        .unique();
      const title = list?.posts.find((post) => post.url === url)?.title;
      const articleId =
        existing?._id ?? (await ctx.db.insert("articles", { url, title }));
      articles.push((await ctx.db.get("articles", articleId))!);
    }
    await createEpisodes(ctx, { articles, language, blogId });
    return null;
  },
});

export const savePosts = internalMutation({
  args: {
    blogId: v.id("blogs"),
    startedAt: v.number(),
    posts: v.array(post),
  },
  returns: v.null(),
  handler: async (ctx, { blogId, startedAt, posts }) => {
    const blog = await ctx.db.get("blogs", blogId);
    if (blog?.startedAt !== startedAt) return null;
    const list = await ctx.db
      .query("blogPosts")
      .withIndex("by_blog", (q) => q.eq("blogId", blogId))
      .unique();
    if (list === null) {
      await ctx.db.insert("blogPosts", { blogId, posts });
    } else {
      await ctx.db.patch("blogPosts", list._id, { posts });
    }
    await ctx.db.patch("blogs", blogId, { status: "ready" });
    return null;
  },
});

export const markFailed = internalMutation({
  args: { blogId: v.id("blogs"), startedAt: v.number(), error: v.string() },
  returns: v.null(),
  handler: async (ctx, { blogId, startedAt, error }) => {
    const blog = await ctx.db.get("blogs", blogId);
    if (blog?.startedAt !== startedAt) return null;
    await ctx.db.patch("blogs", blogId, { status: "failed", error });
    return null;
  },
});
