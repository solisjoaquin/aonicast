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
import { episodeLanguage, scriptTurn } from "./podcast";
import schema from "./schema";

// AssemblyAI's free plan allows 50 speech requests a minute. Few parallel steps
// and slow retries keep a couple of simultaneous episodes within that.
const workflow = new WorkflowManager(components.workflow, {
  workpoolOptions: {
    maxParallelism: 3,
    retryActionsByDefault: true,
    defaultRetryBehavior: { maxAttempts: 4, initialBackoffMs: 5_000, base: 2 },
  },
});

// Each episode costs real money and there is no sign-in yet, so the limits are
// shared by everyone using the deployment.
const rateLimiter = new RateLimiter(components.rateLimiter, {
  generateEpisode: {
    kind: "token bucket",
    rate: 2,
    period: MINUTE,
    capacity: 2,
  },
  generateEpisodeDaily: {
    kind: "fixed window",
    rate: 20,
    period: 24 * HOUR,
  },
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
    const recordedTurns =
      episode.status === "recording"
        ? (await getClips(ctx, episode._id)).length
        : 0;
    return {
      episode,
      recordedTurns,
      audioUrl: episode.audioId
        ? await ctx.storage.getUrl(episode.audioId)
        : null,
    };
  },
});

/** Starts an episode, unless this one is already done or under way. */
export const generate = mutation({
  args: { articleId: v.id("articles"), language: episodeLanguage },
  returns: v.id("episodes"),
  handler: async (ctx, { articleId, language }) => {
    const article = await ctx.db.get("articles", articleId);
    if (article?.status !== "ready") {
      throw new ConvexError("Import the article before making an episode.");
    }
    const existing = await findEpisode(ctx, articleId, language);
    if (existing !== null && existing.status !== "failed") return existing._id;

    const { ok, retryAfter } = await rateLimiter.limit(ctx, "generateEpisode");
    if (!ok) {
      const seconds = Math.ceil(retryAfter / 1000);
      throw new ConvexError(`Too many episodes. Try again in ${seconds}s.`);
    }
    const daily = await rateLimiter.limit(ctx, "generateEpisodeDaily");
    if (!daily.ok) {
      throw new ConvexError(
        "Today's episode limit is used up. Try again later.",
      );
    }

    if (existing !== null) await ctx.db.delete("episodes", existing._id);
    const episodeId = await ctx.db.insert("episodes", {
      articleId,
      language,
      status: "writing",
    });
    await start(
      ctx,
      internal.episodes.produce,
      { episodeId },
      { onComplete: internal.episodes.finish, context: { episodeId } },
    );
    return episodeId;
  },
});

export const produce = workflow
  .define({
    args: { episodeId: v.id("episodes") },
    returns: v.null(),
  })
  .handler(async (step, { episodeId }): Promise<null> => {
    const script = await step.runAction(internal.assemblyai.writeScript, {
      episodeId,
    });
    if (script.error !== null) {
      await step.runMutation(internal.episodes.markFailed, {
        episodeId,
        error: script.error,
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

export const getSource = internalQuery({
  args: { episodeId: v.id("episodes") },
  returns: v.object({
    language: episodeLanguage,
    title: v.string(),
    site: v.string(),
    markdown: v.string(),
  }),
  handler: async (ctx, { episodeId }) => {
    const { articleId, language } = await getEpisode(ctx, episodeId);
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
  },
  returns: v.null(),
  handler: async (ctx, { episodeId, audioId, durationSeconds }) => {
    await ctx.db.patch("episodes", episodeId, {
      status: "ready",
      audioId,
      durationSeconds,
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
