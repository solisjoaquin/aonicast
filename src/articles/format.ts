const SPOKEN_WORDS_PER_MINUTE = 150;

export function siteName(url: string): string {
  return new URL(url).hostname.replace(/^www\./, "");
}

/** Rough length of the article if it were read aloud. */
export function listeningTime(wordCount: number): string {
  const minutes = Math.max(1, Math.round(wordCount / SPOKEN_WORDS_PER_MINUTE));
  return `about ${minutes} min read aloud`;
}
