import { Button } from "@/components/ui/button";
import { EmbedCode } from "@/episodes/EmbedCode";
import { EpisodeProgress } from "@/episodes/EpisodeProgress";
import { LanguageSelect } from "@/episodes/LanguageSelect";
import { messageOf } from "@/lib/errors";
import { EpisodePlayer } from "@/player/EpisodePlayer";
import { Transcript } from "@/player/Transcript";
import { useMutation, useQuery } from "convex/react";
import { useState } from "react";
import { api } from "../../convex/_generated/api";
import { Doc } from "../../convex/_generated/dataModel";
import {
  EpisodeLanguage,
  LANGUAGES,
  toEpisodeLanguage,
} from "../../convex/podcast";

export function EpisodePanel({
  article,
  initialLanguage = toEpisodeLanguage(article.language),
}: {
  article: Doc<"articles">;
  initialLanguage?: EpisodeLanguage;
}) {
  const [language, setLanguage] = useState(initialLanguage);
  const [error, setError] = useState<string | null>(null);
  const [isStarting, setIsStarting] = useState(false);
  const generate = useMutation(api.episodes.generate);
  const result = useQuery(api.episodes.get, {
    articleId: article._id,
    language,
  });

  const start = async () => {
    setError(null);
    setIsStarting(true);
    try {
      await generate({ articleId: article._id, language });
    } catch (error) {
      setError(messageOf(error, "The episode couldn't start. Try again."));
    } finally {
      setIsStarting(false);
    }
  };

  const episode = result?.episode;
  const canGenerate = result === null || episode?.status === "failed";
  const problem = error ?? episode?.error;
  return (
    <section aria-labelledby="episode-heading" className="mt-10 border-t pt-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2
          id="episode-heading"
          className="text-2xl font-semibold tracking-tight"
        >
          {episode?.title ?? "Podcast episode"}
        </h2>
        <LanguageSelect
          value={language}
          onChange={(next) => {
            setLanguage(next);
            setError(null);
          }}
        />
      </div>

      {canGenerate && (
        <div className="mt-3">
          {problem ? (
            <p role="alert" className="text-destructive">
              {problem}
            </p>
          ) : (
            <p className="text-muted-foreground">
              {LANGUAGES[language].host.name} and{" "}
              {LANGUAGES[language].cohost.name} talk through this post in about
              five minutes.
            </p>
          )}
          <Button
            className="mt-4"
            onClick={() => void start()}
            disabled={isStarting}
          >
            {episode ? "Try again" : "Make episode"}
          </Button>
        </div>
      )}
      {result && !canGenerate && (
        <EpisodeBody key={result.episode._id} {...result} />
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
  if (status !== "ready") {
    return (
      <div className="mt-3">
        <EpisodeProgress
          status={status}
          recordedTurns={recordedTurns}
          turnCount={turns.length}
        />
        {turns.length > 0 && (
          <div className="mt-8">
            <Transcript language={language} turns={turns} />
          </div>
        )}
      </div>
    );
  }
  if (audioUrl === null) return null;
  return (
    <div className="mt-8">
      <EpisodePlayer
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
        The script and the voices are AI.
      </p>
      <EmbedCode episodeId={episode._id} title={title} />
    </div>
  );
}
