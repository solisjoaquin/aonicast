import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { api } from "../convex/_generated/api";
import {
  countWords,
  normalizeArticleUrl,
  withoutImages,
  withoutTitleHeading,
} from "../convex/articleText";
import { Backend, createBackend, json, mockProviders, settle } from "./setup";

const TEXT = "Hello world word ".repeat(60);
const page = (markdown = TEXT, statusCode = 200) =>
  json({
    success: true,
    data: {
      markdown,
      metadata: {
        title: ["A post", "A post"],
        author: "Ada",
        language: "en",
        statusCode,
      },
    },
  });

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubEnv("FIRECRAWL_API_KEY", "test-key");
  vi.spyOn(console, "error").mockImplementation(() => {});
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

async function importArticle(backend: Backend, url: string) {
  const articleId = await backend.mutation(api.articles.importFromUrl, { url });
  await settle(backend);
  const result = await backend.query(api.articles.get, { articleId });
  return result!;
}

test("imports an article through Firecrawl", async () => {
  const requests = mockProviders(() => page());
  const { article, markdown } = await importArticle(
    createBackend(),
    "example.com/post#comments",
  );

  expect(requests).toHaveLength(1);
  expect(requests[0]).toMatchObject({
    url: "https://api.firecrawl.dev/v2/scrape",
    authorization: "Bearer test-key",
    body: {
      url: "https://example.com/post",
      formats: ["markdown"],
      onlyMainContent: true,
    },
  });
  expect(article).toMatchObject({
    status: "ready",
    title: "A post",
    author: "Ada",
    wordCount: 180,
  });
  expect(markdown).toContain("Hello world");
});

test("reuses an article instead of paying for the same page twice", async () => {
  const requests = mockProviders(() => page());
  const backend = createBackend();
  const first = await importArticle(backend, "https://example.com/post");
  const second = await importArticle(backend, "https://example.com/post");
  expect(second.article._id).toBe(first.article._id);
  expect(requests).toHaveLength(1);
});

test.each([
  ["no credits", () => json({}, 402), /out of credits/],
  ["a bad key", () => json({}, 401), /rejected the API key/],
  ["a page that is gone", () => page(TEXT, 404), /error \(404\)/],
  ["a page with no article", () => page("Hi"), /No article text/],
  ["a page that is too long", () => page("word ".repeat(50_000)), /too long/],
])("explains %s, then allows a retry", async (_, failure, message) => {
  let respond = failure;
  mockProviders(() => respond());
  const backend = createBackend();
  const failed = await importArticle(backend, "https://example.com/post");
  expect(failed.article.status).toBe("failed");
  expect(failed.article.error).toMatch(message);

  respond = page;
  const retried = await importArticle(backend, "https://example.com/post");
  expect(retried.article._id).toBe(failed.article._id);
  expect(retried.article.status).toBe("ready");
});

test("limits how fast articles are imported", async () => {
  mockProviders(() => page());
  const backend = createBackend();
  const start = (n: number) =>
    backend.mutation(api.articles.importFromUrl, { url: `example.com/${n}` });
  for (let n = 0; n < 5; n++) await start(n);
  await expect(start(5)).rejects.toThrow(/Too many imports/);
  await settle(backend);
});

test("treats an unknown address as a missing article", async () => {
  const result = await createBackend().query(api.articles.get, {
    articleId: "nope",
  });
  expect(result).toBeNull();
});

test("only accepts public web addresses", () => {
  expect(normalizeArticleUrl(" example.com:8080/a#b ")).toBe(
    "https://example.com:8080/a",
  );
  for (const input of [
    "",
    "hello",
    "ftp://example.com",
    "javascript:alert(1)",
    "http://localhost/admin",
    "https://user:password@example.com",
  ]) {
    expect(normalizeArticleUrl(input), input).toBeNull();
  }
});

test("keeps only the words of an article", () => {
  expect(withoutImages("a\n\n[![x](i.png)](l)\n\n![y](z.png)\n\nb")).toBe(
    "a\n\nb",
  );
  expect(withoutTitleHeading("# T\n\nx\n\n## T", "T")).toBe("x\n\n## T");
  expect(countWords("El niño [corrió](https://a.b/c) rápido")).toBe(4);
});
