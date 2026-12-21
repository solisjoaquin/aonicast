import { EpisodePlayer } from "@/player/EpisodePlayer";
import { useQuery } from "convex/react";
import { api } from "../../convex/_generated/api";

/** The player alone, to show inside someone else's page. */
export function EmbedPage({ episodeId }: { episodeId: string }) {
  const episode = useQuery(api.episodes.getForEmbed, { episodeId });

  if (episode === undefined) return null;
  if (episode === null) {
    return (
      <p className="p-4 text-muted-foreground">
        This episode is no longer available.
      </p>
    );
  }
  const { audioUrl, durationSeconds, ...rest } = episode;
  return (
    <div className="p-4">
      <div className="mb-3 flex items-baseline justify-between gap-4">
        <h1 className="truncate font-semibold tracking-tight">
          {episode.title}
        </h1>
        <a
          href="/"
          target="_blank"
          rel="noreferrer"
          className="shrink-0 text-sm text-muted-foreground underline-offset-4 hover:underline"
        >
          AI voices by aonicast
        </a>
      </div>
      <EpisodePlayer
        isEmbedded
        episode={{ ...rest, src: audioUrl, duration: durationSeconds }}
      />
    </div>
  );
}
