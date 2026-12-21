/** Returns a canonical http(s) URL, or null if the input isn't a public one. */
export function normalizeArticleUrl(input: string): string | null {
  const trimmed = input.trim();
  if (trimmed === "" || trimmed.length > 2000) return null;
  let url: URL;
  try {
    url = new URL(
      /^[a-z][a-z\d+.-]*:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`,
    );
  } catch {
    return null;
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") return null;
  if (url.username !== "" || url.password !== "") return null;
  if (!url.hostname.includes(".")) return null;
  url.hash = "";
  return url.toString();
}

/** Page metadata can repeat a tag, in which case Firecrawl returns an array. */
export function firstText(value: unknown): string | undefined {
  const first: unknown = Array.isArray(value) ? value[0] : value;
  if (typeof first !== "string") return undefined;
  return first.trim() || undefined;
}

/** Drops images: a podcast script only needs the words. */
export function withoutImages(markdown: string): string {
  return markdown
    .replace(/!\[[^\]]*\]\([^)]*\)/g, "")
    .replace(/\[\s*\]\([^)]*\)/g, "")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

export function countWords(markdown: string): number {
  const text = markdown.replace(/\]\([^)]*\)/g, "]");
  return text.match(/[\p{L}\p{N}][\p{L}\p{N}'’-]*/gu)?.length ?? 0;
}

/** Drops a top-level heading that repeats the title, which is shown apart. */
export function withoutTitleHeading(markdown: string, title: string): string {
  return markdown
    .split("\n")
    .filter((line) => line.trim() !== `# ${title}`)
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}
