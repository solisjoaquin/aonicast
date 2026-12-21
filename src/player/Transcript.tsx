import { cn } from "@/lib/utils";
import { formatTime } from "@/player/time";
import { EpisodeLanguage, LANGUAGES, ScriptTurn } from "../../convex/podcast";

export function Transcript({
  language,
  turns,
  turnStarts,
  currentIndex = null,
  onPlayFrom,
}: {
  language: EpisodeLanguage;
  turns: ScriptTurn[];
  turnStarts?: number[];
  currentIndex?: number | null;
  onPlayFrom?: (seconds: number) => void;
}) {
  return (
    <details className="group mt-4 border-t pt-4">
      <summary className="cursor-pointer rounded-sm text-sm font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
        Transcript
      </summary>
      <ol lang={language} className="mt-4 space-y-5">
        {turns.map((turn, index) => {
          const start = turnStarts?.[index];
          return (
            <li
              key={index}
              aria-current={index === currentIndex ? "true" : undefined}
              className="grid gap-1 sm:grid-cols-[8rem_minmax(0,1fr)]"
            >
              <p className="flex items-baseline gap-2 text-sm sm:pt-0.5">
                <span
                  className={cn(
                    "font-medium",
                    turn.speaker === "cohost" && "text-voice",
                  )}
                >
                  {LANGUAGES[language][turn.speaker].name}
                </span>
                {start !== undefined && onPlayFrom && (
                  <button
                    type="button"
                    onClick={() => onPlayFrom(start)}
                    aria-label={`Play from ${formatTime(start)}`}
                    className="rounded-sm tabular-nums text-muted-foreground underline-offset-4 hover:text-foreground hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    {formatTime(start)}
                  </button>
                )}
              </p>
              <p
                className={cn(
                  "max-w-prose font-serif text-lg leading-relaxed",
                  currentIndex !== null &&
                    index !== currentIndex &&
                    "text-muted-foreground",
                )}
              >
                {turn.text}
              </p>
            </li>
          );
        })}
      </ol>
    </details>
  );
}
