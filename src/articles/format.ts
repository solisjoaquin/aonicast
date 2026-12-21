export function siteName(url: string): string {
  return new URL(url).hostname.replace(/^www\./, "");
}
