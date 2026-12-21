import { siteName } from "@/articles/format";
import { useQuery } from "convex/react";
import { api } from "../../convex/_generated/api";

const STATUS_TEXT = {
  importing: "Importing…",
  ready: null,
  failed: "Import failed",
};

/** The latest imports. Renders nothing until there is at least one. */
export function ArticleList({ onOpen }: { onOpen: (id: string) => void }) {
  const articles = useQuery(api.articles.list);
  if (!articles?.length) return null;
  return (
    <section
      aria-labelledby="articles-heading"
      className="container pb-20 sm:pb-28"
    >
      <h2
        id="articles-heading"
        className="text-2xl font-semibold tracking-tight"
      >
        Recently imported
      </h2>
      <ul className="mt-6 divide-y border-y">
        {articles.map((article) => (
          <li key={article._id}>
            <button
              type="button"
              onClick={() => onOpen(article._id)}
              className="flex w-full flex-col gap-1 py-4 text-left hover:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring sm:flex-row sm:items-baseline sm:justify-between sm:gap-8"
            >
              <span className="min-w-0 break-words font-medium">
                {article.title ?? article.url}
              </span>
              <span className="shrink-0 text-sm text-muted-foreground">
                {STATUS_TEXT[article.status] ?? siteName(article.url)}
              </span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
