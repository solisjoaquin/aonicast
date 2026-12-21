import { siteName } from "@/articles/format";
import { EpisodePanel } from "@/episodes/EpisodePanel";
import { useQuery } from "convex/react";
import Markdown from "react-markdown";
import { api } from "../../convex/_generated/api";
import { Id } from "../../convex/_generated/dataModel";

export function ArticleReader({
  articleId,
}: {
  articleId: Id<"articles"> | null;
}) {
  const result = useQuery(api.articles.get, articleId ? { articleId } : "skip");

  if (articleId === null) {
    return <Note>Import an article, or pick one from the list.</Note>;
  }
  if (result === undefined) return <Note>Loading…</Note>;
  if (result === null) return <Note>This article no longer exists.</Note>;

  const { article, markdown } = result;
  if (article.status === "importing") {
    return <Note>Reading {siteName(article.url)}…</Note>;
  }
  if (article.status === "failed") {
    return (
      <div role="alert">
        <h2 className="font-medium">Couldn't import this article</h2>
        <p className="mt-1 text-muted-foreground">{article.error}</p>
        <p className="mt-3 break-all text-sm text-muted-foreground">
          {article.url}
        </p>
      </div>
    );
  }

  return (
    <article className="min-w-0">
      <h2 className="text-balance text-2xl font-semibold tracking-tight">
        {article.title}
      </h2>
      <p className="mt-2 text-sm text-muted-foreground">
        <a
          href={article.url}
          target="_blank"
          rel="noreferrer"
          className="underline underline-offset-4 hover:text-foreground"
        >
          {siteName(article.url)}
        </a>
        {article.author && ` · ${article.author}`}
      </p>
      <EpisodePanel key={article._id} article={article} />
      <h3 className="mt-10 text-sm font-medium">Article</h3>
      <div className="prose prose-stone mt-3 max-w-prose break-words dark:prose-invert">
        <Markdown>{markdown}</Markdown>
      </div>
    </article>
  );
}

function Note({ children }: { children: React.ReactNode }) {
  return (
    <p role="status" className="text-muted-foreground">
      {children}
    </p>
  );
}
