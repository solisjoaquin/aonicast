import { Transcript } from "@/player/Transcript";
import { Waveform } from "@/player/Waveform";
import { useLoudness } from "@/player/loudness";
import { formatTime, indexAt, sentenceAt } from "@/player/time";
import { usePlayer } from "@/player/usePlayer";
import { cn } from "@/lib/utils";
import { DownloadIcon, ResetIcon } from "@radix-ui/react-icons";
import { ComponentProps } from "react";
import { EpisodeLanguage, LANGUAGES, ScriptTurn } from "../../convex/podcast";

const SKIP_SECONDS = 15;

export type PlayableEpisode = {
  title: string;
  src: string;
  language: EpisodeLanguage;
  duration: number;
  turns: ScriptTurn[];
  /** Missing on episodes recorded before the times were saved. */
  turnStarts?: number[];
  /** Measured from the audio when missing. */
  levels?: number[];
};

export function EpisodePlayer({
  episode,
  isEmbedded = false,
}: {
  episode: PlayableEpisode;
  /** Smaller, without a transcript, and light on the page around it. */
  isEmbedded?: boolean;
}) {
  const { title, src, language, duration, turns, turnStarts } = episode;
  const player = usePlayer(duration);
  const { time } = player;
  const hasStarted = player.isPlaying || time > 0;
  const levels = useLoudness(src, episode.levels, !isEmbedded || hasStarted);

  const currentIndex = turnStarts ? indexAt(turnStarts, time) : null;
  return (
    <div>
      <audio ref={player.audioRef} src={src} preload="metadata" />
      <Waveform
        levels={levels}
        className={isEmbedded ? "h-14" : "h-20 sm:h-28"}
        duration={duration}
        time={time}
        onSeek={player.seek}
        speakerAt={(seconds) =>
          turnStarts ? turns[indexAt(turnStarts, seconds)].speaker : null
        }
      />

      <div
        className={cn(
          "flex items-center gap-2 sm:gap-3",
          isEmbedded ? "mt-3" : "mt-5",
        )}
      >
        <button
          type="button"
          onClick={player.toggle}
          aria-label={player.isPlaying ? `Pause ${title}` : `Play ${title}`}
          className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-foreground text-background transition-transform focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background active:scale-95"
        >
          <svg viewBox="0 0 24 24" aria-hidden="true" className="h-5 w-5">
            <path
              fill="currentColor"
              d={
                player.isPlaying
                  ? "M6 4h4v16H6zM14 4h4v16h-4z"
                  : "M7 3.5v17L21 12z"
              }
            />
          </svg>
        </button>
        <Control
          onClick={() => player.seek(time - SKIP_SECONDS)}
          aria-label={`Back ${SKIP_SECONDS} seconds`}
        >
          <ResetIcon />
          {SKIP_SECONDS}
        </Control>
        <Control
          onClick={player.nextSpeed}
          aria-label={`Speed ${player.speed}x. Change speed`}
        >
          {player.speed}x
        </Control>
        <span className="ml-auto text-sm tabular-nums text-muted-foreground">
          {formatTime(time)} / {formatTime(duration)}
        </span>
        <a
          href={src}
          target="_blank"
          rel="noreferrer"
          download
          aria-label="Download MP3"
          title="Download MP3"
          className="flex h-10 w-10 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <DownloadIcon />
        </a>
      </div>

      {player.hasFailed && (
        <p role="alert" className="mt-4 text-sm text-destructive">
          The audio couldn't load. Reload the page to try again.
        </p>
      )}
      {turnStarts && currentIndex !== null && (
        <Caption
          isSmall={isEmbedded}
          language={language}
          turn={turns[currentIndex]}
          progress={
            (time - turnStarts[currentIndex]) /
            ((turnStarts[currentIndex + 1] ?? duration) -
              turnStarts[currentIndex])
          }
        />
      )}
      {!isEmbedded && (
        <Transcript
          language={language}
          turns={turns}
          turnStarts={turnStarts}
          currentIndex={time > 0 ? currentIndex : null}
          onPlayFrom={player.playFrom}
        />
      )}
    </div>
  );
}

function Caption({
  language,
  turn,
  progress,
  isSmall,
}: {
  language: EpisodeLanguage;
  turn: ScriptTurn;
  progress: number;
  isSmall: boolean;
}) {
  return (
    // Screen readers have the transcript; this would interrupt the audio.
    <div
      aria-hidden="true"
      lang={language}
      className={isSmall ? "mt-3" : "mt-6 min-h-28 sm:min-h-24"}
    >
      <p
        className={cn(
          "text-sm font-medium",
          turn.speaker === "cohost" && "text-voice",
        )}
      >
        {LANGUAGES[language][turn.speaker].name}
      </p>
      <p
        className={cn(
          "mt-1 max-w-3xl text-pretty font-serif leading-snug",
          isSmall
            ? "line-clamp-3 text-lg leading-snug"
            : "text-xl leading-snug sm:text-2xl sm:leading-snug",
        )}
      >
        {sentenceAt(turn.text, progress)}
      </p>
    </div>
  );
}

function Control({ className, ...props }: ComponentProps<"button">) {
  return (
    <button
      type="button"
      className={cn(
        "flex h-10 min-w-10 items-center justify-center gap-1 rounded-md px-2 text-sm tabular-nums text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
        className,
      )}
      {...props}
    />
  );
}
