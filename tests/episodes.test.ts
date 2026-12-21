import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { api } from "../convex/_generated/api";
import { Id } from "../convex/_generated/dataModel";
import { parseScript } from "../convex/openai";
import { EpisodeLanguage, toEpisodeLanguage } from "../convex/podcast";
import {
  ApiRequest,
  Backend,
  createBackend,
  json,
  mockProviders,
  settle,
} from "./setup";

// One second of audio at the app's bit rate of 96 kbps.
const CLIP_BYTES = 12_000;
const TURNS = Array.from({ length: 12 }, (_, index) => ({
  speaker: index % 2 === 0 ? "host" : "cohost",
  text: `[laughs] This is turn ${index}.`,
}));

const script = (text = JSON.stringify({ title: "An episode", turns: TURNS })) =>
  json({
    status: "completed",
    output: [
      { type: "reasoning" },
      { type: "message", content: [{ type: "output_text", text }] },
    ],
  });
/** A clip whose bytes all hold its turn number, to check the final order. */
const clip = ({ body }: ApiRequest) =>
  new Response(
    new Uint8Array(CLIP_BYTES).fill(Number(/\d+/.exec(body.text as string))),
  );

const isScriptRequest = ({ url }: ApiRequest) => url.includes("openai.com");

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubEnv("OPENAI_API_KEY", "openai-key");
  vi.stubEnv("ASSEMBLYAI_API_KEY", "assemblyai-key");
  vi.spyOn(console, "error").mockImplementation(() => {});
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

async function addArticle(backend: Backend) {
  return await backend.run(async (ctx) => {
    const articleId = await ctx.db.insert("articles", {
      url: "https://www.example.com/post",
      status: "ready",
      startedAt: 0,
      title: "A post",
    });
    await ctx.db.insert("articleBodies", { articleId, markdown: "Some text" });
    return articleId;
  });
}

async function makeEpisode(
  backend: Backend,
  articleId: Id<"articles">,
  language: EpisodeLanguage = "es",
) {
  await backend.mutation(api.episodes.generate, { articleId, language });
  await settle(backend);
  const result = await backend.query(api.episodes.get, { articleId, language });
  return result!;
}

const countStored = (backend: Backend) =>
  backend.run(async (ctx) => ({
    clips: (await ctx.db.query("episodeClips").collect()).length,
    files: (await ctx.db.system.query("_storage").collect()).length,
  }));

test("writes a script, records every turn and joins the clips", async () => {
  const requests = mockProviders((request) =>
    isScriptRequest(request) ? script() : clip(request),
  );
  const backend = createBackend();
  const { episode, audioUrl } = await makeEpisode(
    backend,
    await addArticle(backend),
  );

  expect(episode).toMatchObject({
    status: "ready",
    title: "An episode",
    durationSeconds: 12,
    turnStarts: TURNS.map((_, index) => index),
  });
  expect(audioUrl).toBeTruthy();

  const [scriptRequest, ...speechRequests] = requests;
  expect(scriptRequest.authorization).toBe("Bearer openai-key");
  expect(speechRequests).toHaveLength(TURNS.length);
  for (const { url, authorization, body } of speechRequests) {
    expect(url).toBe("https://tts.us.assemblyai.com/v1/speech");
    expect(authorization).toBe("assemblyai-key");
    expect(body).toMatchObject({ language: "spanish", encoding: "mp3" });
    expect(body.text).not.toContain("[laughs]");
  }
  expect(new Set(speechRequests.map(({ body }) => body.voice_id))).toEqual(
    new Set(["aai-malvina", "aai-antonioluis"]),
  );

  const order = await backend.run(async (ctx) => {
    const audio = await ctx.storage.get(episode.audioId!);
    const bytes = new Uint8Array(await audio!.arrayBuffer());
    return TURNS.map((_, index) => bytes[index * CLIP_BYTES]);
  });
  expect(order).toEqual(TURNS.map((_, index) => index));
  expect(await countStored(backend)).toEqual({ clips: 0, files: 1 });
});

test("makes each episode once per article and language", async () => {
  const requests = mockProviders((request) =>
    isScriptRequest(request) ? script() : clip(request),
  );
  const backend = createBackend();
  const articleId = await addArticle(backend);
  await makeEpisode(backend, articleId);
  await makeEpisode(backend, articleId);
  expect(requests).toHaveLength(1 + TURNS.length);
});

test("retries only the steps that fail", async () => {
  let scripts = 0;
  let speeches = 0;
  mockProviders((request) => {
    if (isScriptRequest(request)) {
      return scripts++ === 0 ? script("not JSON") : script();
    }
    return speeches++ < 2 ? json({}, 429) : clip(request);
  });
  const backend = createBackend();
  const { episode } = await makeEpisode(backend, await addArticle(backend));
  expect(episode.status).toBe("ready");
  expect(scripts).toBe(2);
  expect(speeches).toBe(TURNS.length + 2);
});

test("cleans up after a failure and lets the listener try again", async () => {
  let isBroke = true;
  mockProviders((request) => {
    if (isScriptRequest(request)) return script();
    return isBroke ? json({}, 402) : clip(request);
  });
  const backend = createBackend();
  const articleId = await addArticle(backend);
  const failed = await makeEpisode(backend, articleId);
  expect(failed.episode.status).toBe("failed");
  expect(failed.episode.error).toMatch(/AssemblyAI account is out of credits/);
  expect(await countStored(backend)).toEqual({ clips: 0, files: 0 });

  isBroke = false;
  const retried = await makeEpisode(backend, articleId);
  expect(retried.episode.status).toBe("ready");
});

test.each([
  [
    "a refused request",
    () => json({ error: { message: "bad model" } }, 400),
    "OpenAI refused the request (400): bad model",
  ],
  [
    "an empty balance",
    () => json({ error: { type: "insufficient_quota" } }, 429),
    "The OpenAI account is out of credits or over its spend limit.",
  ],
  [
    "a model refusal",
    () =>
      json({
        status: "completed",
        output: [{ type: "message", content: [{ type: "refusal" }] }],
      }),
    "The model declined to write about this article.",
  ],
])("doesn't retry %s", async (_, respond, message) => {
  const requests = mockProviders(respond);
  const backend = createBackend();
  const { episode } = await makeEpisode(backend, await addArticle(backend));
  expect(episode.error).toBe(message);
  expect(requests).toHaveLength(1);
});

test("rejects a script that would cost too much to record", () => {
  const long = TURNS.map((turn) => ({ ...turn, text: "x".repeat(1_000) }));
  expect(() =>
    parseScript(JSON.stringify({ title: "Long", turns: long })),
  ).toThrow(/Unusable script/);
});

test("picks a language from the article's", () => {
  expect(toEpisodeLanguage("es-AR")).toBe("es");
  expect(toEpisodeLanguage("pt")).toBe("en");
  expect(toEpisodeLanguage(undefined)).toBe("en");
});
