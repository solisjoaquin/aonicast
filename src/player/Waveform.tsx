import { formatTime } from "@/player/time";
import { cn } from "@/lib/utils";
import { BAR_COUNT } from "@/player/loudness";
import { ScriptTurn } from "../../convex/podcast";

const QUIET = 0.08;
/** The height of every bar while the audio hasn't been measured. */
const UNKNOWN = 0.35;

/** The episode as bars, colored by who is speaking. Drag it to seek. */
export function Waveform({
  levels,
  duration,
  time,
  speakerAt,
  onSeek,
  className,
}: {
  levels: number[] | null;
  duration: number;
  time: number;
  speakerAt: (seconds: number) => ScriptTurn["speaker"] | null;
  onSeek: (seconds: number) => void;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "relative rounded-sm outline-2 outline-offset-8 outline-ring has-[:focus-visible]:outline",
        className,
      )}
    >
      <svg
        viewBox={`0 0 ${BAR_COUNT} 100`}
        preserveAspectRatio="none"
        aria-hidden="true"
        className="h-full w-full"
      >
        {Array.from({ length: BAR_COUNT }, (_, bar) => {
          const height = Math.max(levels?.[bar] ?? UNKNOWN, QUIET) * 100;
          const start = (bar / BAR_COUNT) * duration;
          return (
            <rect
              key={bar}
              x={bar + 0.2}
              y={(100 - height) / 2}
              width={0.6}
              height={height}
              className={cn(
                speakerAt(start) === "cohost"
                  ? "fill-voice"
                  : "fill-foreground",
                start >= time && "opacity-30",
              )}
            />
          );
        })}
      </svg>
      <input
        type="range"
        min={0}
        max={duration}
        step={1}
        value={time}
        onChange={(event) => onSeek(Number(event.target.value))}
        aria-label="Position in the episode"
        aria-valuetext={`${formatTime(time)} of ${formatTime(duration)}`}
        className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
      />
    </div>
  );
}
