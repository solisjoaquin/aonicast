import { useEffect, useState } from "react";

export const BAR_COUNT = 140;

/** Measures an audio file as `BAR_COUNT` loudness values from 0 to 1. */
async function measureLoudness(src: string): Promise<number[]> {
  const response = await fetch(src);
  if (!response.ok) throw new Error(`Audio responded ${response.status}`);
  // A low sample rate is plenty for a waveform and keeps memory small.
  const context = new OfflineAudioContext(1, 1, 8000);
  const audio = await context.decodeAudioData(await response.arrayBuffer());
  const samples = audio.getChannelData(0);
  const size = Math.max(1, Math.floor(samples.length / BAR_COUNT));

  const levels = Array.from({ length: BAR_COUNT }, (_, bar) => {
    let sum = 0;
    for (let i = bar * size; i < (bar + 1) * size; i++) {
      sum += (samples[i] ?? 0) ** 2;
    }
    return Math.sqrt(sum / size);
  });
  const loudest = Math.max(...levels) || 1;
  return levels.map((level) => level / loudest);
}

/**
 * The waveform of an episode, or null until it is known. Measuring downloads
 * the whole audio, so it waits until `shouldMeasure`.
 */
export function useLoudness(
  src: string,
  known: number[] | undefined,
  shouldMeasure: boolean,
): number[] | null {
  const [measured, setMeasured] = useState<number[] | null>(null);
  useEffect(() => {
    if (known || !shouldMeasure) return;
    let isCurrent = true;
    measureLoudness(src).then(
      (levels) => isCurrent && setMeasured(levels),
      // The player works without a waveform, so this isn't shown.
      (error) => console.warn("Could not draw the waveform:", error),
    );
    return () => {
      isCurrent = false;
    };
  }, [src, known, shouldMeasure]);
  return known ?? measured;
}
