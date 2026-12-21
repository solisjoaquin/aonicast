export function formatTime(seconds: number): string {
  const whole = Math.floor(seconds);
  const rest = String(whole % 60).padStart(2, "0");
  return `${Math.floor(whole / 60)}:${rest}`;
}

/** The index of the last start at or before `time`. */
export function indexAt(starts: number[], time: number): number {
  let index = 0;
  while (index + 1 < starts.length && starts[index + 1] <= time) index++;
  return index;
}

/**
 * The sentence being spoken `progress` (0 to 1) of the way through a turn. Its
 * place is estimated from its share of the characters.
 */
export function sentenceAt(text: string, progress: number): string {
  const sentences = text.match(/[^.!?…]+[.!?…]+["'”’)]*(?=\s|$)\s*|.+$/g) ?? [
    text,
  ];
  let end = 0;
  for (const sentence of sentences) {
    end += sentence.length;
    if (progress * text.length < end) return sentence.trim();
  }
  return sentences[sentences.length - 1].trim();
}
