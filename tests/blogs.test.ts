import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { api } from "../convex/_generated/api";
import {
  countWords,
  normalizeArticleUrl,
  withoutImages,
  withoutTitleHeading,
} from "../convex/articleText";
import { isOnBlog, pickPosts, toBlog } from "../convex/blogPosts";
import {
  ApiRequest,
  Backend,
  clip,
  createBackend,
  json,
  mockProviders,
  page,
  script,
  settle,
} from "./setup";

const LINKS = [
  { url: "https://example.com/", title: "Example" },
  { url: "https://example.com/about", title: "About" },
  { url: "https://example.com/blog/first-post-ever", title: "First" },
  { url: "https://example.com/blog/second-post-ever", title: "Second" },
  { url: "https://example.com/blog/third-post-ever", title: "Third" },
  { url: "https://example.com/blog/fourth-post-ever", title: "Fourth" },
];
const post = (name: string) => `https://example.com/blog/${name}-post-ever`;

/** Providers that all work, which a test can override by request. */
function respond(request: ApiRequest): Response {
  if (request.url.endsWith("/map")) return json({ links: LINKS });
  if (request.url.endsWith("/scrape")) return page();
  return request.url.includes("openai.com") ? script() : clip(request);
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubEnv("FIRECRAWL_API_KEY", "firecrawl-key");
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

async function findBlog(backend: Backend, address = "example.com/blog") {
  const blogId = await backend.mutation(api.blogs.find, { address });
  await settle(backend);
  return blogId;
}

const getBlog = async (backend: Backend, blogId: string) =>
  (await backend.query(api.blogs.get, { blogId }))!;

test("lists a blog's posts with one Firecrawl map", async () => {
  const requests = mockProviders(respond);
  const backend = createBackend();
  const blogId = await findBlog(backend);

  expect(requests).toHaveLength(1);
  expect(requests[0]).toMatchObject({
    url: "https://api.firecrawl.dev/v2/map",
    authorization: "Bearer firecrawl-key",
    body: { url: "https://example.com" },
  });
  expect(await getBlog(backend, blogId)).toMatchObject({
    blog: { key: "example.com", status: "ready" },
    episodesLeft: 3,
    episodes: [],
  });
  const posts = await backend.query(api.blogs.listPosts, { blogId });
  expect(posts.map(({ title }) => title)).toEqual([
    "First",
    "Second",
    "Third",
    "Fourth",
  ]);

  // The same blog, written in another way, isn't searched again.
  expect(await findBlog(backend, "https://www.example.com")).toBe(blogId);
  expect(requests).toHaveLength(1);
});

test("explains a failed search and allows another", async () => {
  let isBroke = true;
  mockProviders((request) => (isBroke ? json({}, 402) : respond(request)));
  const backend = createBackend();
  const blogId = await findBlog(backend);
  const { blog } = await getBlog(backend, blogId);
  expect(blog.status).toBe("failed");
  expect(blog.error).toMatch(/Firecrawl account is out of credits/);

  isBroke = false;
  expect(await findBlog(backend)).toBe(blogId);
  expect((await getBlog(backend, blogId)).blog.status).toBe("ready");
});

test("only reads the posts that are chosen", async () => {
  const requests = mockProviders(respond);
  const backend = createBackend();
  const blogId = await findBlog(backend);
  await backend.mutation(api.blogs.makeEpisodes, {
    blogId,
    urls: [post("first"), post("third")],
    language: "en",
  });
  // Titles are known before anything is read.
  const started = await getBlog(backend, blogId);
  expect(started.episodes).toMatchObject([
    { status: "reading", articleTitle: "Third" },
    { status: "reading", articleTitle: "First" },
  ]);

  await settle(backend);
  const scraped = requests.filter(({ url }) => url.endsWith("/scrape"));
  expect(scraped.map(({ body }) => body.url).sort()).toEqual([
    post("first"),
    post("third"),
  ]);
  const { episodes, episodesLeft } = await getBlog(backend, blogId);
  expect(episodes.map(({ status }) => status)).toEqual(["ready", "ready"]);
  expect(episodesLeft).toBe(1);
  expect(await backend.query(api.episodes.listRecent, {})).toHaveLength(2);
});

test("gives a blog three episodes, in any mix of posts and languages", async () => {
  mockProviders(respond);
  const backend = createBackend();
  const blogId = await findBlog(backend);
  const make = (urls: string[]) =>
    backend.mutation(api.blogs.makeEpisodes, { blogId, urls, language: "en" });

  await expect(
    make(["first", "second", "third", "fourth"].map(post)),
  ).rejects.toThrow(/Pick 1 to 3 posts/);
  await make([post("first"), post("second")]);
  await settle(backend);
  await expect(make([post("third"), post("fourth")])).rejects.toThrow(
    /can only have 1 more/,
  );

  const [{ articleId }] = (await getBlog(backend, blogId)).episodes;
  await backend.mutation(api.episodes.generate, { articleId, language: "es" });
  await settle(backend);
  await expect(make([post("third")])).rejects.toThrow(/already has its 3/);
  await expect(
    backend.mutation(api.episodes.generate, { articleId, language: "fr" }),
  ).rejects.toThrow(/already has its 3/);
  // Asking for one that exists is fine, and makes nothing.
  await make([post("first")]);
  expect((await getBlog(backend, blogId)).episodes).toHaveLength(3);
});

test.each([
  ["is gone", () => page("Some text", 404), /error \(404\)/],
  ["has no text", () => page("Hi"), /no text to talk about/],
])("a post that %s costs no script and no place", async (_, read, message) => {
  const requests = mockProviders((request) =>
    request.url.endsWith("/scrape") ? read() : respond(request),
  );
  const backend = createBackend();
  const blogId = await findBlog(backend);
  await backend.mutation(api.blogs.makeEpisodes, {
    blogId,
    urls: [post("first")],
    language: "en",
  });
  await settle(backend);
  const { episodes, episodesLeft } = await getBlog(backend, blogId);
  expect(episodes[0].status).toBe("failed");
  expect(episodes[0].error).toMatch(message);
  expect(episodesLeft).toBe(3);
  expect(requests.map(({ url }) => url)).toEqual([
    "https://api.firecrawl.dev/v2/map",
    "https://api.firecrawl.dev/v2/scrape",
  ]);
});

test("takes a pasted link, but only from the same blog", async () => {
  mockProviders(respond);
  const backend = createBackend();
  const blogId = await findBlog(backend);
  const make = (url: string) =>
    backend.mutation(api.blogs.makeEpisodes, {
      blogId,
      urls: [url],
      language: "en",
    });
  await expect(make("https://other.com/post")).rejects.toThrow(
    /isn't a page of example.com/,
  );
  await make("example.com/a-hidden-post");
  await settle(backend);
  expect((await getBlog(backend, blogId)).episodes[0].status).toBe("ready");
});

test("shows an embedded episode, and nothing for an unknown one", async () => {
  mockProviders(respond);
  const backend = createBackend();
  const blogId = await findBlog(backend);
  await backend.mutation(api.blogs.makeEpisodes, {
    blogId,
    urls: [post("first")],
    language: "en",
  });
  await settle(backend);
  const [{ _id }] = (await getBlog(backend, blogId)).episodes;
  const embed = (episodeId: string) =>
    backend.query(api.episodes.getForEmbed, { episodeId });
  expect(await embed(_id)).toMatchObject({
    title: "An episode",
    language: "en",
  });
  expect(await embed("nope")).toBeNull();
});

test("knows which blog an address belongs to", () => {
  expect(toBlog("www.example.com/blog/a?b#c")).toEqual({
    key: "example.com",
    url: "https://www.example.com",
  });
  expect(toBlog("https://medium.com/@ada/a-post-1f2e")).toEqual({
    key: "medium.com/@ada",
    url: "https://medium.com/@ada",
  });
  expect(toBlog("not a blog")).toBeNull();
  expect(isOnBlog("https://blog.example.com/a", "example.com")).toBe(true);
  expect(isOnBlog("https://notexample.com/a", "example.com")).toBe(false);
  expect(isOnBlog("https://medium.com/@bob/a", "medium.com/@ada")).toBe(false);
});

test("tells posts from other pages", () => {
  const paths = [
    "/",
    "/blog",
    "/tag/news",
    "/author/ada",
    "/rss.html",
    "/2026/12",
    "/logo.png",
    "/search?q=a",
    "/words.html",
    "/blog/a-long-story-short",
    "/blog/a-long-story-short/",
    "/2026/12/hello",
  ];
  const posts = pickPosts(
    paths.map((path) => ({ url: `https://example.com${path}` })),
    "example.com",
  );
  expect(posts).toEqual([
    {
      url: "https://example.com/blog/a-long-story-short",
      title: "A long story short",
    },
    { url: "https://example.com/2026/12/hello", title: "Hello" },
    { url: "https://example.com/words.html", title: "Words" },
  ]);
});

test("removes the site's name from titles", () => {
  const titles = ["One | Ada's blog", "Two | Ada's blog", "Three - a story"];
  const posts = pickPosts(
    titles.map((title, i) => ({ url: `https://example.com/p/${i}a`, title })),
    "example.com",
  );
  expect(posts.map(({ title }) => title)).toEqual([
    "One",
    "Two",
    "Three - a story",
  ]);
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

test("keeps only the words of a post", () => {
  expect(withoutImages("a\n\n[![x](i.png)](l)\n\n![y](z.png)\n\nb")).toBe(
    "a\n\nb",
  );
  expect(withoutTitleHeading("# T\n\nx\n\n## T", "T")).toBe("x\n\n## T");
  expect(countWords("El niño [corrió](https://a.b/c) rápido")).toBe(4);
});
