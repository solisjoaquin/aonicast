import { siteName } from "@/articles/format";
import { cn } from "@/lib/utils";
import { useQuery } from "convex/react";
import { api } from "../../convex/_generated/api";
import { Id } from "../../convex/_generated/dataModel";

const STATUS_TEXT = {
  importing: "Importing…",
  ready: null,
  failed: "Import failed",
};

export function ArticleList({
  selectedId,
  onSelect,
}: {
  selectedId: Id<"articles"> | null;
  onSelect: (articleId: Id<"articles">) => void;
}) {
  const articles = useQuery(api.articles.list);
  return (
    <nav aria-labelledby="articles-heading">
      <h2 id="articles-heading" className="text-sm font-medium">
        Articles
      </h2>
      {articles === undefined && (
        <p className="mt-3 text-sm text-muted-foreground">Loading…</p>
      )}
      {articles?.length === 0 && (
        <p className="mt-3 text-sm text-muted-foreground">
          Nothing imported yet.
        </p>
      )}
      <ul className="-mx-3 mt-2 space-y-1">
        {articles?.map((article) => (
          <li key={article._id}>
            <button
              type="button"
              onClick={() => onSelect(article._id)}
              aria-current={article._id === selectedId ? "true" : undefined}
              className={cn(
                "w-full rounded-md px-3 py-2 text-left transition-colors hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                article._id === selectedId && "bg-muted",
              )}
            >
              <span className="line-clamp-2 break-words text-sm font-medium">
                {article.title ?? article.url}
              </span>
              <span className="mt-0.5 block truncate text-xs text-muted-foreground">
                {STATUS_TEXT[article.status] ?? siteName(article.url)}
              </span>
            </button>
          </li>
        ))}
      </ul>
    </nav>
  );
}
