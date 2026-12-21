import { Button } from "@/components/ui/button";
import { useMutation, useQuery } from "convex/react";
import { ConvexError } from "convex/values";
import { useId, useState } from "react";
import { api } from "../../convex/_generated/api";
import { Doc } from "../../convex/_generated/dataModel";
import {
  EpisodeLanguage,
  LANGUAGES,
  toEpisodeLanguage,
} from "../../convex/podcast";

const LANGUAGE_CODES = Object.keys(LANGUAGES) as EpisodeLanguage[];

export function EpisodePanel({ article }: { article: Doc<"articles"> }) {
  const [language, setLanguage] = useState(() =>
    toEpisodeLanguage(article.language),
  );
  const [error, setError] = useState<string | null>(null);
  const [isStarting, setIsStarting] = useState(false);
  const generate = useMutation(api.episodes.generate);
  const result = useQuery(api.episodes.get, {
    articleId: article._id,
    language,
  });
  const languageId = useId();

  const start = async () => {
    setError(null);
    setIsStarting(true);
    try {
      await generate({ articleId: article._id, language });
    } catch (error) {
      setError(
        error instanceof ConvexError && typeof error.data === "string"
          ? error.data
          : "The episode couldn't start. Try again.",
      );
    } finally {
      setIsStarting(false);
    }
  };

  const episode = result?.episode;
  const canGenerate = result === null || episode?.status === "failed";
  const problem = error ?? episode?.error;
  return (
    <section
      aria-labelledby={`${languageId}-heading`}
      className="mt-6 rounded-lg border bg-muted/40 p-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h3 id={`${languageId}-heading`} className="font-medium">
          {episode?.title ?? "Podcast episode"}
        </h3>
        <div className="flex items-center gap-2 text-sm">
          <label htmlFor={languageId} className="text-muted-foreground">
            Language
          </label>
          <select
            id={languageId}
            value={language}
            onChange={(event) => {
              setLanguage(event.target.value as EpisodeLanguage);
              setError(null);
            }}
            className="h-9 rounded-md border bg-background px-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            {LANGUAGE_CODES.map((code) => (
              <option key={code} value={code}>
                {LANGUAGES[code].label}
              </option>
            ))}
          </select>
        </div>
      </div>

      {canGenerate && (
        <div className="mt-3">
          {!problem && (
            <p className="text-sm text-muted-foreground">
              {LANGUAGES[language].host.name} and{" "}
              {LANGUAGES[language].cohost.name} talk through this article in
              about five minutes.
            </p>
          )}
          {problem && (
            <p role="alert" className="text-sm text-red-700 dark:text-red-400">
              {problem}
            </p>
          )}
          <Button
            className="mt-4"
            onClick={() => void start()}
            disabled={isStarting}
          >
            {episode ? "Try again" : "Generate episode"}
          </Button>
        </div>
      )}
      {result && episode && (
        <EpisodeBody
          episode={episode}
          recordedTurns={result.recordedTurns}
          audioUrl={result.audioUrl}
        />
      )}
    </section>
  );
}

function EpisodeBody({
  episode,
  recordedTurns,
  audioUrl,
}: {
  episode: Doc<"episodes">;
  recordedTurns: number;
  audioUrl: string | null;
}) {
  const speakers = LANGUAGES[episode.language];
  const turns = episode.turns ?? [];
  if (episode.status === "failed") return null;
  if (episode.status === "writing") {
    return (
      <p role="status" className="mt-3 text-sm text-muted-foreground">
        Writing the script…
      </p>
    );
  }
  return (
    <>
      {episode.status === "recording" && (
        <div className="mt-3">
          <p role="status" className="text-sm text-muted-foreground">
            {recordedTurns < turns.length
              ? "Recording the voices…"
              : "Putting the episode together…"}
          </p>
          <div
            role="progressbar"
            aria-label="Recorded turns"
            aria-valuenow={recordedTurns}
            aria-valuemin={0}
            aria-valuemax={turns.length}
            className="mt-2 h-2 overflow-hidden rounded-full bg-border"
          >
            <div
              className="h-full bg-primary transition-[width]"
              style={{ width: `${(recordedTurns / turns.length) * 100}%` }}
            />
          </div>
        </div>
      )}
      {audioUrl && (
        <>
          <audio
            controls
            preload="metadata"
            src={audioUrl}
            aria-label={episode.title}
            className="mt-4 w-full"
          />
          <p className="mt-2 text-xs text-muted-foreground">
            {formatDuration(episode.durationSeconds ?? 0)} · Written and voiced
            by AI from this article.
          </p>
        </>
      )}
      <details className="mt-4 text-sm">
        <summary className="cursor-pointer font-medium">Transcript</summary>
        <dl lang={episode.language} className="mt-3 space-y-3">
          {turns.map((turn, index) => (
            <div key={index}>
              <dt className="font-medium">{speakers[turn.speaker].name}</dt>
              <dd className="mt-0.5 max-w-prose text-muted-foreground">
                {turn.text}
              </dd>
            </div>
          ))}
        </dl>
      </details>
    </>
  );
}

function formatDuration(seconds: number): string {
  const rest = String(seconds % 60).padStart(2, "0");
  return `${Math.floor(seconds / 60)}:${rest}`;
}
