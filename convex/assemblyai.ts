import { v } from "convex/values";
import { internal } from "./_generated/api";
import { ActionCtx, env, internalAction } from "./_generated/server";
import {
  asStepResult,
  callProvider,
  PermanentError,
  stepResult,
} from "./apiCall";
import { LANGUAGES } from "./podcast";

const SPEECH_URL = "https://tts.us.assemblyai.com/v1/speech";
const MP3_BITS_PER_SECOND = 96_000;

export const recordTurn = internalAction({
  args: { episodeId: v.id("episodes"), turnIndex: v.number() },
  returns: stepResult,
  handler: async (ctx, { episodeId, turnIndex }) =>
    await asStepResult(async () => {
      const { language, turn } = await ctx.runQuery(internal.episodes.getTurn, {
        episodeId,
        turnIndex,
      });
      const { assemblyLanguage, ...speakers } = LANGUAGES[language];
      if (!env.ASSEMBLYAI_API_KEY) {
        throw new PermanentError(
          "ASSEMBLYAI_API_KEY is not set on this Convex deployment.",
        );
      }
      const response = await callProvider("AssemblyAI", {
        url: SPEECH_URL,
        authorization: env.ASSEMBLYAI_API_KEY,
        body: {
          text: turn.text,
          voice_id: speakers[turn.speaker].voiceId,
          language: assemblyLanguage,
          encoding: "mp3",
          bit_rate: MP3_BITS_PER_SECOND,
          // Streamed MP3 has no header frame, so clips can be joined end to end.
          stream: true,
        },
      });
      const audioId = await storeMp3(ctx, [await response.arrayBuffer()]);
      await ctx.runMutation(internal.episodes.saveClip, {
        episodeId,
        turnIndex,
        audioId,
      });
    }),
});

export const joinClips = internalAction({
  args: { episodeId: v.id("episodes") },
  returns: v.null(),
  handler: async (ctx, { episodeId }) => {
    const audioIds = await ctx.runQuery(internal.episodes.getClipAudioIds, {
      episodeId,
    });
    const clips = await Promise.all(
      audioIds.map(async (audioId) => {
        const clip = await ctx.storage.get(audioId);
        if (clip === null) throw new Error(`Missing clip ${audioId}`);
        return await clip.arrayBuffer();
      }),
    );
    // The bit rate is constant, so a clip's size gives its exact length.
    const turnStarts: number[] = [];
    let seconds = 0;
    for (const clip of clips) {
      turnStarts.push(seconds);
      seconds += (clip.byteLength * 8) / MP3_BITS_PER_SECOND;
    }
    await ctx.runMutation(internal.episodes.saveAudio, {
      episodeId,
      audioId: await storeMp3(ctx, clips),
      durationSeconds: seconds,
      turnStarts,
    });
    return null;
  },
});

async function storeMp3(ctx: ActionCtx, parts: ArrayBuffer[]) {
  return await ctx.storage.store(new Blob(parts, { type: "audio/mpeg" }));
}
