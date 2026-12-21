import { HOUR, MINUTE, RateLimiter } from "@convex-dev/rate-limiter";
import {
  cleanup,
  start,
  vResultValidator,
  vWorkflowId,
  WorkflowManager,
} from "@convex-dev/workflow";
import { ConvexError, v } from "convex/values";
import { components, internal } from "./_generated/api";
import { Doc, Id } from "./_generated/dataModel";
import {
  internalMutation,
  internalQuery,
  mutation,
  MutationCtx,
  query,
  QueryCtx,
} from "./_generated/server";
import { BLOG_EPISODE_LIMIT, episodeLanguage, scriptTurn } from "./podcast";
import schema from "./schema";

// AssemblyAI's free plan allows 50 speech requests a minute. Few parallel steps
// and slow retries keep a couple of simultaneous episodes within that.
const workflow = new WorkflowManager(components.workflow, {
  workpoolOptions: {
    maxParallelism: 3,
    retryActionsByDefault: true,
    defaultRetryBehavior: { maxAttempts: 5, initialBackoffMs: 5_000, base: 2 },
  },
});

// Each episode costs real money and there is no sign-in yet, so the limits are
// shared by everyone using the deployment.
const rateLimiter = new RateLimiter(components.rateLimiter, {
  makeEpisode: {
    kind: "token bucket",
    rate: 6,
    period: MINUTE,
    capacity: 6,
  },
  makeEpisodeDaily: { kind: "fixed window", rate: 45, period: 24 * HOUR },
});

/** What a list of episodes shows about each one. */
export const vEpisodeSummary = v.object({
  _id: v.id("episodes"),
  articleId: v.id("articles"),
  articleTitle: v.string(),
  articleUrl: v.string(),
  language: episodeLanguage,
  status: schema.tables.episodes.validator.fields.status,
  title: v.optional(v.string()),
  error: v.optional(v.string()),
  durationSeconds: v.optional(v.number()),
  turnCount: v.number(),
  recordedTurns: v.number(),
});

export const get = query({
  args: { articleId: v.id("articles"), language: episodeLanguage },
  returns: v.union(
    v.null(),
    v.object({
      episode: schema.tables.episodes.validator.extend({
        _id: v.id("episodes"),
        _creationTime: v.number(),
      }),
      recordedTurns: v.number(),
      audioUrl: v.union(v.string(), v.null()),
    }),
  ),
  handler: async (ctx, { articleId, language }) => {
    const episode = await findEpisode(ctx, articleId, language);
    if (episode === null) return null;
    return {
      episode,
      recordedTurns: await countRecordedTurns(ctx, episode),
      audioUrl: episode.audioId
        ? await ctx.storage.getUrl(episode.audioId)
        : null,
    };
  },
});

/** The latest finished episodes. */
export const listRecent = query({
  args: {},
  returns: v.array(vEpisodeSummary),
  handler: async (ctx) => {
    const episodes = await ctx.db
      .query("episodes")
      .withIndex("by_status", (q) => q.eq("status", "ready"))
      .order("desc")
      .take(6);
    return await Promise.all(episodes.map((e) => summarize(ctx, e)));
  },
});

/** What the player needs on someone else's page. Takes the id as plain text. */
export const getForEmbed = query({
  args: { episodeId: v.string() },
  returns: v.union(
    v.null(),
    v.object({
      title: v.string(),
      language: episodeLanguage,
      durationSeconds: v.number(),
      turns: v.array(scriptTurn),
      turnStarts: v.optional(v.array(v.number())),
      audioUrl: v.string(),
    }),
  ),
  handler: async (ctx, args) => {
    const episodeId = ctx.db.normalizeId("episodes", args.episodeId);
    if (episodeId === null) return null;
    const episode = await ctx.db.get("episodes", episodeId);
    const audioUrl = episode?.audioId
      ? await ctx.storage.getUrl(episode.audioId)
      : null;
    if (episode === null || audioUrl === null) return null;
    const { title = "Episode", language, turns = [], turnStarts } = episode;
    const { durationSeconds = 0 } = episode;
    return { title, language, turns, turnStarts, durationSeconds, audioUrl };
  },
});

/** Makes an article's episode in one more language, or retries a failed one. */
export const generate = mutation({
  args: { articleId: v.id("articles"), language: episodeLanguage },
  returns: v.null(),
  handler: async (ctx, { articleId, language }) => {
    const article = await ctx.db.get("articles", articleId);
    if (article === null) throw new ConvexError("This post no longer exists.");
    // Every episode of an article counts for the blog that first chose it.
    const sibling = await ctx.db
      .query("episodes")
      .withIndex("by_article_and_language", (q) => q.eq("articleId", articleId))
      .first();
    await createEpisodes(ctx, {
      articles: [article],
      language,
      blogId: sibling?.blogId,
    });
    return null;
  },
});

/**
 * Starts the episodes that aren't done or under way yet. All of them start, or
 * none does.
 */
export async function createEpisodes(
  ctx: MutationCtx,
  {
    articles,
    language,
    blogId,
  }: {
    articles: Doc<"articles">[];
    language: Doc<"episodes">["language"];
    blogId?: Id<"blogs">;
  },
) {
  const missing: { articleId: Id<"articles">; failed?: Id<"episodes"> }[] = [];
  for (const { _id: articleId } of articles) {
    const existing = await findEpisode(ctx, articleId, language);
    if (existing === null || existing.status === "failed") {
      missing.push({ articleId, failed: existing?._id });
    } else if (existing.blogId === undefined && blogId !== undefined) {
      await ctx.db.patch("episodes", existing._id, { blogId });
    }
  }
  if (missing.length === 0) return;

  if (blogId !== undefined) {
    const left = BLOG_EPISODE_LIMIT - (await countBlogEpisodes(ctx, blogId));
    if (missing.length > left) {
      throw new ConvexError(
        left > 0
          ? `This blog can only have ${left} more.`
          : `This blog already has its ${BLOG_EPISODE_LIMIT} episodes.`,
      );
    }
  }
  const count = missing.length;
  const minute = await rateLimiter.limit(ctx, "makeEpisode", { count });
  if (!minute.ok) {
    const seconds = Math.ceil(minute.retryAfter / 1000);
    throw new ConvexError(`Too many episodes. Try again in ${seconds}s.`);
  }
  const daily = await rateLimiter.limit(ctx, "makeEpisodeDaily", { count });
  if (!daily.ok) {
    throw new ConvexError("Today's episode limit is used up. Try tomorrow.");
  }

  for (const { articleId, failed } of missing) {
    if (failed) await ctx.db.delete("episodes", failed);
    const episodeId = await ctx.db.insert("episodes", {
      articleId,
      blogId,
      language,
      status: "reading",
    });
    await start(
      ctx,
      internal.episodes.produce,
      { episodeId },
      { onComplete: internal.episodes.finish, context: { episodeId } },
    );
  }
}

/** Failed episodes don't count, so a blog can replace them. */
export async function countBlogEpisodes(ctx: QueryCtx, blogId: Id<"blogs">) {
  const episodes = await getBlogEpisodes(ctx, blogId);
  return episodes.filter(({ status }) => status !== "failed").length;
}

export async function summarizeBlogEpisodes(
  ctx: QueryCtx,
  blogId: Id<"blogs">,
) {
  const episodes = await getBlogEpisodes(ctx, blogId);
  return await Promise.all(episodes.map((e) => summarize(ctx, e)));
}

async function getBlogEpisodes(ctx: QueryCtx, blogId: Id<"blogs">) {
  return await ctx.db
    .query("episodes")
    .withIndex("by_blog", (q) => q.eq("blogId", blogId))
    .order("desc")
    .take(50);
}

async function summarize(ctx: QueryCtx, episode: Doc<"episodes">) {
  const { _id, articleId, language, status, title, error } = episode;
  const article = (await ctx.db.get("articles", articleId))!;
  return {
    _id,
    articleId,
    articleTitle: article.title ?? article.url,
    articleUrl: article.url,
    language,
    status,
    title,
    error,
    durationSeconds: episode.durationSeconds,
    turnCount: episode.turns?.length ?? 0,
    recordedTurns: await countRecordedTurns(ctx, episode),
  };
}

async function countRecordedTurns(ctx: QueryCtx, episode: Doc<"episodes">) {
  if (episode.status !== "recording") return 0;
  return (await getClips(ctx, episode._id)).length;
}

export const produce = workflow
  .define({
    args: { episodeId: v.id("episodes") },
    returns: v.null(),
  })
  .handler(async (step, { episodeId }): Promise<null> => {
    for (const prepare of [
      internal.firecrawl.readArticle,
      internal.openai.writeScript,
    ]) {
      const { error } = await step.runAction(prepare, { episodeId });
      if (error === null) continue;
      await step.runMutation(internal.episodes.markFailed, {
        episodeId,
        error,
      });
      return null;
    }

    const turnCount = await step.runQuery(internal.episodes.countTurns, {
      episodeId,
    });
    const turns = await Promise.all(
      Array.from({ length: turnCount }, (_, turnIndex) =>
        step.runAction(internal.assemblyai.recordTurn, {
          episodeId,
          turnIndex,
        }),
      ),
    );
    for (const { error } of turns) {
      if (error === null) continue;
      await step.runMutation(internal.episodes.markFailed, {
        episodeId,
        error,
      });
      return null;
    }

    await step.runAction(internal.assemblyai.joinClips, { episodeId });
    return null;
  });

/** Runs once when the workflow ends, whether it worked or not. */
export const finish = internalMutation({
  args: {
    workflowId: vWorkflowId,
    result: vResultValidator,
    context: v.object({ episodeId: v.id("episodes") }),
  },
  returns: v.null(),
  handler: async (ctx, { workflowId, result, context: { episodeId } }) => {
    // Null if the user already replaced a failed episode with a new attempt.
    const episode = await ctx.db.get("episodes", episodeId);
    if (result.kind !== "success" && episode !== null) {
      await ctx.db.patch("episodes", episodeId, {
        status: "failed",
        error: "Something went wrong while making this episode. Try again.",
      });
    }
    await deleteClips(ctx, episodeId);
    await cleanup(ctx, components.workflow, workflowId);
    return null;
  },
});

export const markFailed = internalMutation({
  args: { episodeId: v.id("episodes"), error: v.string() },
  returns: v.null(),
  handler: async (ctx, { episodeId, error }) => {
    await ctx.db.patch("episodes", episodeId, { status: "failed", error });
    return null;
  },
});

/** The article an episode still has to read, or null if its text is here. */
export const getUnreadArticle = internalQuery({
  args: { episodeId: v.id("episodes") },
  returns: v.union(
    v.null(),
    v.object({ articleId: v.id("articles"), url: v.string() }),
  ),
  handler: async (ctx, { episodeId }) => {
    const { articleId } = await getEpisode(ctx, episodeId);
    const body = await ctx.db
      .query("articleBodies")
      .withIndex("by_article", (q) => q.eq("articleId", articleId))
      .unique();
    if (body !== null) return null;
    const article = await ctx.db.get("articles", articleId);
    if (article === null) throw new Error(`No article ${articleId}`);
    return { articleId, url: article.url };
  },
});

/** Moves an episode on to writing and returns what the script is about. */
export const startWriting = internalMutation({
  args: { episodeId: v.id("episodes") },
  returns: v.object({
    language: episodeLanguage,
    title: v.string(),
    site: v.string(),
    markdown: v.string(),
  }),
  handler: async (ctx, { episodeId }) => {
    const { articleId, language } = await getEpisode(ctx, episodeId);
    await ctx.db.patch("episodes", episodeId, { status: "writing" });
    const article = await ctx.db.get("articles", articleId);
    const body = await ctx.db
      .query("articleBodies")
      .withIndex("by_article", (q) => q.eq("articleId", articleId))
      .unique();
    if (article === null || body === null) {
      throw new Error(`Article ${articleId} has no text`);
    }
    const site = new URL(article.url).hostname.replace(/^www\./, "");
    return {
      language,
      title: article.title ?? site,
      site,
      markdown: body.markdown,
    };
  },
});

export const countTurns = internalQuery({
  args: { episodeId: v.id("episodes") },
  returns: v.number(),
  handler: async (ctx, { episodeId }) => {
    const { turns } = await getEpisode(ctx, episodeId);
    return turns?.length ?? 0;
  },
});

export const getTurn = internalQuery({
  args: { episodeId: v.id("episodes"), turnIndex: v.number() },
  returns: v.object({ language: episodeLanguage, turn: scriptTurn }),
  handler: async (ctx, { episodeId, turnIndex }) => {
    const { language, turns } = await getEpisode(ctx, episodeId);
    const turn = turns?.[turnIndex];
    if (turn === undefined) throw new Error(`No turn ${turnIndex}`);
    return { language, turn };
  },
});

export const getClipAudioIds = internalQuery({
  args: { episodeId: v.id("episodes") },
  returns: v.array(v.id("_storage")),
  handler: async (ctx, { episodeId }) => {
    const clips = await getClips(ctx, episodeId);
    return clips.map((clip) => clip.audioId);
  },
});

export const saveScript = internalMutation({
  args: {
    episodeId: v.id("episodes"),
    title: v.string(),
    turns: v.array(scriptTurn),
  },
  returns: v.null(),
  handler: async (ctx, { episodeId, title, turns }) => {
    await ctx.db.patch("episodes", episodeId, {
      status: "recording",
      title,
      turns,
    });
    return null;
  },
});

export const saveClip = internalMutation({
  args: {
    episodeId: v.id("episodes"),
    turnIndex: v.number(),
    audioId: v.id("_storage"),
  },
  returns: v.null(),
  handler: async (ctx, clip) => {
    // A retried step can record the same turn twice. Keep the first.
    const existing = await ctx.db
      .query("episodeClips")
      .withIndex("by_episode_and_turn", (q) =>
        q.eq("episodeId", clip.episodeId).eq("turnIndex", clip.turnIndex),
      )
      .unique();
    if (existing === null) {
      await ctx.db.insert("episodeClips", clip);
    } else {
      await ctx.storage.delete(clip.audioId);
    }
    return null;
  },
});

export const saveAudio = internalMutation({
  args: {
    episodeId: v.id("episodes"),
    audioId: v.id("_storage"),
    durationSeconds: v.number(),
    turnStarts: v.array(v.number()),
  },
  returns: v.null(),
  handler: async (ctx, { episodeId, ...audio }) => {
    await ctx.db.patch("episodes", episodeId, {
      status: "ready",
      ...audio,
    });
    return null;
  },
});

async function findEpisode(
  ctx: QueryCtx,
  articleId: Id<"articles">,
  language: Doc<"episodes">["language"],
) {
  return await ctx.db
    .query("episodes")
    .withIndex("by_article_and_language", (q) =>
      q.eq("articleId", articleId).eq("language", language),
    )
    .unique();
}

async function getEpisode(ctx: QueryCtx, episodeId: Id<"episodes">) {
  const episode = await ctx.db.get("episodes", episodeId);
  if (episode === null) throw new Error(`No episode ${episodeId}`);
  return episode;
}

/** The recorded clips, in script order. */
async function getClips(ctx: QueryCtx, episodeId: Id<"episodes">) {
  return await ctx.db
    .query("episodeClips")
    .withIndex("by_episode_and_turn", (q) => q.eq("episodeId", episodeId))
    .take(100);
}

async function deleteClips(ctx: MutationCtx, episodeId: Id<"episodes">) {
  for (const clip of await getClips(ctx, episodeId)) {
    await ctx.storage.delete(clip.audioId);
    await ctx.db.delete("episodeClips", clip._id);
  }
}
