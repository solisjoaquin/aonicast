import { Doc } from "../../convex/_generated/dataModel";

/** What an unfinished episode is doing, live. */
export function EpisodeProgress({
  status,
  recordedTurns,
  turnCount,
}: {
  status: Doc<"episodes">["status"];
  recordedTurns: number;
  turnCount: number;
}) {
  if (status !== "recording") {
    return (
      <p role="status" className="text-muted-foreground">
        {status === "reading" ? "Reading the post…" : "Writing the script…"}
      </p>
    );
  }
  return (
    <>
      <p role="status" className="text-muted-foreground">
        {recordedTurns < turnCount
          ? "Recording the voices…"
          : "Putting the episode together…"}
      </p>
      <div
        role="progressbar"
        aria-label="Recorded turns"
        aria-valuenow={recordedTurns}
        aria-valuemin={0}
        aria-valuemax={turnCount}
        className="mt-3 h-1 overflow-hidden bg-border"
      >
        <div
          className="h-full bg-foreground transition-[width]"
          style={{ width: `${(recordedTurns / turnCount) * 100}%` }}
        />
      </div>
    </>
  );
}
