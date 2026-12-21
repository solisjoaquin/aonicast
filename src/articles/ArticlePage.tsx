import { siteName } from "@/articles/format";
import { EpisodePanel } from "@/episodes/EpisodePanel";
import { useQuery } from "convex/react";
import Markdown from "react-markdown";
import { api } from "../../convex/_generated/api";
import { EpisodeLanguage } from "../../convex/podcast";

export function ArticlePage({
  articleId,
  language,
}: {
  articleId: string;
  language?: EpisodeLanguage;
}) {
  const result = useQuery(api.articles.get, { articleId });

  if (!result) {
    return (
      <p
        role="status"
        className="container max-w-4xl py-12 text-muted-foreground sm:py-20"
      >
        {result === undefined
          ? "Loading…"
          : "There is no post at this address."}
      </p>
    );
  }

  const { article, markdown } = result;
  return (
    <article className="container max-w-4xl py-12 sm:py-20">
      <h1 className="text-balance break-words text-3xl font-semibold tracking-tighter sm:text-5xl sm:leading-[1.05]">
        {article.title ?? article.url}
      </h1>
      <p className="mt-4 text-muted-foreground">
        {article.author && `By ${article.author} on `}
        <a
          href={article.url}
          target="_blank"
          rel="noreferrer"
          className="underline underline-offset-4 hover:text-foreground"
        >
          {siteName(article.url)}
        </a>
      </p>
      <EpisodePanel article={article} initialLanguage={language} />
      {markdown !== null && (
        <details className="mt-10 border-t pt-4">
          <summary className="cursor-pointer rounded-sm text-sm font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
            Text of the post
          </summary>
          <div className="prose prose-neutral mt-6 max-w-prose break-words font-serif text-lg dark:prose-invert prose-headings:font-sans prose-headings:tracking-tight">
            <Markdown>{markdown}</Markdown>
          </div>
        </details>
      )}
    </article>
  );
}
