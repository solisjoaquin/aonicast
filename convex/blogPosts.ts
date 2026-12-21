import { normalizeArticleUrl } from "./articleText";

/** Sites that host many blogs, one under each first part of the path. */
const SHARED_HOSTS = new Set(["medium.com", "dev.to", "hashnode.com"]);

/** Path parts that belong to pages that aren't posts. */
const OTHER_PAGES =
  /^(tags?|topics?|categor(y|ies)|authors?|users?|page|about(-us|-me)?|contact(-us)?|privacy(-policy)?|terms(-of-(service|use))?|legal|cookies?(-policy)?|login|sign-?(in|up)|register|account|search|feed|rss|sitemap|cart|checkout|shop|products?|pricing|careers|jobs|subscribe|newsletter|wp-(admin|content|json|login))$/i;
/** Pages that list posts. The posts under them are fine. */
const INDEX_PAGES =
  /^(index|home|blog|posts?|articles?|essays|news|stories|writing|archives?|videos)$/i;
const POST_SECTIONS =
  /^(blog|posts?|p|articles?|essays|news|stories|writing)$/i;
const FILES = /\.(?!html?$|php$|aspx?$)[a-z\d]{2,5}$/i;

const MAX_POSTS = 300;

export type Post = { url: string; title: string };

const bareHost = (url: URL) => url.hostname.replace(/^www\./, "");
const pathParts = (url: URL) => url.pathname.split("/").filter(Boolean);

/**
 * Finds the blog an address belongs to. The key names the blog the same way for
 * its home page and for any of its posts.
 */
export function toBlog(input: string): { key: string; url: string } | null {
  const normalized = normalizeArticleUrl(input);
  if (normalized === null) return null;
  const url = new URL(normalized);
  const host = bareHost(url);
  const [owner] = pathParts(url);
  return SHARED_HOSTS.has(host) && owner
    ? { key: `${host}/${owner}`, url: `${url.origin}/${owner}` }
    : { key: host, url: url.origin };
}

/** Whether an address is part of a blog, subdomains included. */
export function isOnBlog(address: string, key: string): boolean {
  const url = new URL(address);
  const [host, owner] = key.split("/");
  if (owner) return bareHost(url) === host && pathParts(url)[0] === owner;
  return bareHost(url) === host || url.hostname.endsWith(`.${host}`);
}

/** Picks the posts out of every page found on a site, likeliest first. */
export function pickPosts(
  pages: { url: string; title?: string }[],
  key: string,
): Post[] {
  const posts = new Map<string, Post & { score: number }>();
  for (const page of pages) {
    const normalized = normalizeArticleUrl(page.url);
    if (normalized === null || !isOnBlog(normalized, key)) continue;
    const url = new URL(normalized);
    const score = scorePost(url, key);
    // The same page often appears with and without www or a final slash.
    const id = `${bareHost(url)}${url.pathname.replace(/\/$/, "")}`;
    if (score === null || posts.has(id)) continue;
    const title = page.title?.replace(/\s+/g, " ").trim() || titleFromPath(url);
    posts.set(id, { url: normalized, title, score });
  }
  const sorted = [...posts.values()]
    .sort((a, b) => b.score - a.score)
    .slice(0, MAX_POSTS)
    .map(({ url, title }) => ({ url, title }));
  return withoutSiteName(sorted);
}

/** How much an address looks like a post, or null if it isn't one. */
function scorePost(url: URL, key: string): number | null {
  const parts = pathParts(url).slice(key.includes("/") ? 1 : 0);
  const last = parts[parts.length - 1];
  if (last === undefined || url.search !== "" || FILES.test(last)) return null;
  const slug = last.replace(/\.\w+$/, "");
  if ([...parts, slug].some((part) => OTHER_PAGES.test(part))) return null;
  // Also drops date archives, such as /2026/12.
  if (INDEX_PAGES.test(slug) || /^\d+$/.test(slug)) return null;

  let score = 0;
  if (parts.slice(0, -1).some((part) => POST_SECTIONS.test(part))) score += 2;
  if (/\/(19|20)\d\d\//.test(url.pathname)) score += 2;
  if (slug.split(/[-_]/).length >= 3) score += 1;
  return score;
}

function titleFromPath(url: URL): string {
  const parts = pathParts(url);
  let slug = parts[parts.length - 1].replace(/\.\w+$/, "");
  try {
    slug = decodeURIComponent(slug);
  } catch {
    // Keep the slug as it is written.
  }
  const words = slug.replace(/[-_]+/g, " ").trim();
  return words.charAt(0).toUpperCase() + words.slice(1);
}

/** Removes an ending that most titles share, like " | My Blog". */
function withoutSiteName(posts: Post[]): Post[] {
  const ending = (title: string) => /\s+[|–—·-]\s+[^|–—·]+$/.exec(title)?.[0];
  const counts = new Map<string, number>();
  for (const { title } of posts) {
    const end = ending(title);
    if (end) counts.set(end, (counts.get(end) ?? 0) + 1);
  }
  return posts.map(({ url, title }) => {
    const end = ending(title);
    const isShared =
      end !== undefined && counts.get(end)! > Math.max(1, posts.length / 3);
    return { url, title: isShared ? title.slice(0, -end.length) : title };
  });
}
