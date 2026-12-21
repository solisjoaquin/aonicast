import { siteName } from "@/articles/format";
import { RouteLink } from "@/components/RouteLink";
import { EpisodeProgress } from "@/episodes/EpisodeProgress";
import { formatTime } from "@/player/time";
import { Navigate } from "@/useRoute";
import { api } from "../../convex/_generated/api";
import { LANGUAGES } from "../../convex/podcast";
import { FunctionReturnType } from "convex/server";

export type EpisodeSummary = FunctionReturnType<
  typeof api.episodes.listRecent
>[number];

export function EpisodeRow({
  episode,
  navigate,
  showSite = false,
}: {
  episode: EpisodeSummary;
  navigate: Navigate;
  showSite?: boolean;
}) {
  const { status, articleTitle, articleUrl, durationSeconds } = episode;
  return (
    <li className="py-4">
      <div className="flex flex-col gap-1 sm:flex-row sm:items-baseline sm:justify-between sm:gap-8">
        <RouteLink
          to={{
            page: "article",
            id: episode.articleId,
            language: episode.language,
          }}
          navigate={navigate}
          className="min-w-0 break-words rounded-sm font-medium underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          {(status === "ready" && episode.title) || articleTitle}
        </RouteLink>
        <span className="shrink-0 text-sm tabular-nums text-muted-foreground">
          {LANGUAGES[episode.language].label}
          {durationSeconds !== undefined && `, ${formatTime(durationSeconds)}`}
        </span>
      </div>
      <div className="mt-1 text-sm">
        {status === "ready" && (
          <p className="break-words text-muted-foreground">
            From {articleTitle}
            {showSite && ` on ${siteName(articleUrl)}`}
          </p>
        )}
        {status === "failed" && (
          <p className="text-destructive">{episode.error}</p>
        )}
        {status !== "ready" && status !== "failed" && (
          <EpisodeProgress {...episode} />
        )}
      </div>
    </li>
  );
}
