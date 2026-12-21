import { v } from "convex/values";
import { internal } from "./_generated/api";
import { env, internalAction } from "./_generated/server";
import {
  countWords,
  firstText,
  withoutImages,
  withoutTitleHeading,
} from "./articleText";

const SCRAPE_URL = "https://api.firecrawl.dev/v2/scrape";
const MIN_WORDS = 50;
const MAX_CHARS = 200_000;

type ScrapeResponse = {
  success?: boolean;
  data?: { markdown?: string; metadata?: Record<string, unknown> };
};

/** An error whose message is safe and useful to show in the app. */
class ImportError extends Error {}

export const scrapeArticle = internalAction({
  args: {
    articleId: v.id("articles"),
    url: v.string(),
    startedAt: v.number(),
  },
  returns: v.null(),
  handler: async (ctx, { articleId, url, startedAt }) => {
    try {
      const article = await scrape(url);
      await ctx.runMutation(internal.articles.saveImported, {
        articleId,
        startedAt,
        ...article,
      });
    } catch (error) {
      console.error("Article import failed:", error);
      await ctx.runMutation(internal.articles.markFailed, {
        articleId,
        startedAt,
        error:
          error instanceof ImportError
            ? error.message
            : "Something went wrong while importing this page. Try again.",
      });
    }
    return null;
  },
});

async function scrape(url: string) {
  if (!env.FIRECRAWL_API_KEY) {
    throw new ImportError(
      "FIRECRAWL_API_KEY is not set on this Convex deployment.",
    );
  }

  const response = await fetch(SCRAPE_URL, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${env.FIRECRAWL_API_KEY}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      url,
      formats: ["markdown"],
      onlyMainContent: true,
      timeout: 60_000,
    }),
    signal: AbortSignal.timeout(90_000),
  });
  if (!response.ok) {
    console.error(
      "Firecrawl responded",
      response.status,
      await response.text(),
    );
    throw new ImportError(messageForStatus(response.status));
  }

  const { success, data } = (await response.json()) as ScrapeResponse;
  const metadata = data?.metadata ?? {};
  // Firecrawl succeeds even when the page itself is a 404 or an error page.
  const pageStatus = metadata.statusCode;
  if (typeof pageStatus === "number" && pageStatus >= 400) {
    throw new ImportError(`The site answered with an error (${pageStatus}).`);
  }

  const markdown = withoutImages(data?.markdown ?? "");
  const wordCount = countWords(markdown);
  if (!success || wordCount < MIN_WORDS) {
    throw new ImportError("No article text was found on this page.");
  }
  if (markdown.length > MAX_CHARS) {
    throw new ImportError("This page is too long to turn into an episode.");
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

function messageForStatus(status: number): string {
  switch (status) {
    case 401:
      return "Firecrawl rejected the API key.";
    case 402:
      return "The Firecrawl account is out of credits.";
    case 403:
      return "Firecrawl can't import this site.";
    case 408:
      return "The page took too long to load. Try again.";
    case 429:
      return "Firecrawl is rate limiting requests. Try again in a minute.";
    default:
      return `Firecrawl couldn't read this page (${status}).`;
  }
}
