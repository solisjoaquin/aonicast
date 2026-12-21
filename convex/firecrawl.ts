import { v } from "convex/values";
import { internal } from "./_generated/api";
import { env, internalAction } from "./_generated/server";
import {
  asStepResult,
  callProvider,
  PermanentError,
  stepResult,
} from "./apiCall";
import {
  countWords,
  firstText,
  withoutImages,
  withoutTitleHeading,
} from "./articleText";
import { pickPosts } from "./blogPosts";

const API_URL = "https://api.firecrawl.dev/v2";
// A map costs one credit however many pages it returns.
const MAX_PAGES = 1_000;
const MIN_WORDS = 50;
const MAX_CHARS = 200_000;

/** Lists a blog's posts with Firecrawl's map, without opening any of them. */
export const findPosts = internalAction({
  args: {
    blogId: v.id("blogs"),
    key: v.string(),
    url: v.string(),
    startedAt: v.number(),
  },
  returns: v.null(),
  handler: async (ctx, { blogId, key, url, startedAt }) => {
    try {
      const { links = [] } = await callFirecrawl<{
        links?: { url: string; title?: string }[];
      }>("map", { url, limit: MAX_PAGES, sitemap: "include" });
      await ctx.runMutation(internal.blogs.savePosts, {
        blogId,
        startedAt,
        posts: pickPosts(links, key),
      });
    } catch (error) {
      console.error("Finding posts failed:", error);
      await ctx.runMutation(internal.blogs.markFailed, {
        blogId,
        startedAt,
        error:
          error instanceof PermanentError
            ? error.message
            : "Something went wrong while looking for posts. Try again.",
      });
    }
    return null;
  },
});

/** Reads an episode's article with Firecrawl's scrape, the first time only. */
export const readArticle = internalAction({
  args: { episodeId: v.id("episodes") },
  returns: stepResult,
  handler: async (ctx, { episodeId }) =>
    await asStepResult(async () => {
      const unread = await ctx.runQuery(internal.episodes.getUnreadArticle, {
        episodeId,
      });
      if (unread === null) return;
      await ctx.runMutation(internal.articles.saveText, {
        articleId: unread.articleId,
        ...(await scrape(unread.url)),
      });
    }),
});

async function scrape(url: string) {
  const { data } = await callFirecrawl<{
    data?: { markdown?: string; metadata?: Record<string, unknown> };
  }>("scrape", {
    url,
    formats: ["markdown"],
    onlyMainContent: true,
    timeout: 60_000,
  });
  const metadata = data?.metadata ?? {};
  // Firecrawl succeeds even when the page itself is a 404 or an error page.
  const pageStatus = metadata.statusCode;
  if (typeof pageStatus === "number" && pageStatus >= 400) {
    throw new PermanentError(
      `The post's page answered with an error (${pageStatus}).`,
    );
  }

  const markdown = withoutImages(data?.markdown ?? "");
  const wordCount = countWords(markdown);
  if (wordCount < MIN_WORDS) {
    throw new PermanentError("This page has no text to talk about.");
  }
  if (markdown.length > MAX_CHARS) {
    throw new PermanentError("This page is too long to turn into an episode.");
  }

  const title =
    firstText(metadata.ogTitle) ??
    firstText(metadata.title) ??
    new URL(url).hostname;
  return {
    title,
    author: firstText(metadata.author),
    language: firstText(metadata.language),
    wordCount,
    markdown: withoutTitleHeading(markdown, title),
  };
}

async function callFirecrawl<Result>(
  endpoint: "map" | "scrape",
  body: object,
): Promise<Result> {
  if (!env.FIRECRAWL_API_KEY) {
    throw new PermanentError(
      "FIRECRAWL_API_KEY is not set on this Convex deployment.",
    );
  }
  const response = await callProvider("Firecrawl", {
    url: `${API_URL}/${endpoint}`,
    authorization: `Bearer ${env.FIRECRAWL_API_KEY}`,
    body,
  });
  return (await response.json()) as Result;
}
