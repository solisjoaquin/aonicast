import { Button } from "@/components/ui/button";
import { EpisodePlayer } from "@/player/EpisodePlayer";
import { Transcript } from "@/player/Transcript";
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
      className="mt-10 border-t pt-8"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2
          id={`${languageId}-heading`}
          className="text-2xl font-semibold tracking-tight"
        >
          {episode?.title ?? "Podcast episode"}
        </h2>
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
            <p className="text-muted-foreground">
              {LANGUAGES[language].host.name} and{" "}
              {LANGUAGES[language].cohost.name} talk through this article in
              about five minutes.
            </p>
          )}
          {problem && (
            <p role="alert" className="text-sm text-destructive">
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
  const { status, language, title = "Episode", turns = [] } = episode;
  if (status === "failed") return null;
  if (status === "writing") {
    return (
      <p role="status" className="mt-3 text-muted-foreground">
        Writing the script…
      </p>
    );
  }
  if (status === "recording") {
    return (
      <div className="mt-3">
        <p role="status" className="text-muted-foreground">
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
          className="mt-4 h-1 overflow-hidden bg-border"
        >
          <div
            className="h-full bg-foreground transition-[width]"
            style={{ width: `${(recordedTurns / turns.length) * 100}%` }}
          />
        </div>
        <div className="mt-8">
          <Transcript language={language} turns={turns} />
        </div>
      </div>
    );
  }
  if (audioUrl === null) return null;
  return (
    <div className="mt-8">
      <EpisodePlayer
        key={episode._id}
        episode={{
          title,
          src: audioUrl,
          language,
          duration: episode.durationSeconds ?? 0,
          turns,
          turnStarts: episode.turnStarts,
        }}
      />
      <p className="mt-6 text-sm text-muted-foreground">
        Script and voices are AI, made from this article. The author isn't
        involved.
      </p>
    </div>
  );
}
