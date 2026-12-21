import { siteName } from "@/articles/format";
import { EpisodePanel } from "@/episodes/EpisodePanel";
import { ArrowLeftIcon } from "@radix-ui/react-icons";
import { useQuery } from "convex/react";
import { ReactNode } from "react";
import Markdown from "react-markdown";
import { api } from "../../convex/_generated/api";

export function ArticlePage({
  articleId,
  onBack,
}: {
  articleId: string;
  onBack: () => void;
}) {
  return (
    <div className="container max-w-4xl py-10 sm:py-14">
      <button
        type="button"
        onClick={onBack}
        className="-ml-2 flex h-9 items-center gap-2 rounded-md px-2 text-sm text-muted-foreground hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        <ArrowLeftIcon aria-hidden="true" />
        Home
      </button>
      <div className="mt-6">
        <Article articleId={articleId} />
      </div>
    </div>
  );
}

function Article({ articleId }: { articleId: string }) {
  const result = useQuery(api.articles.get, { articleId });

  if (result === undefined) return <Note>Loading…</Note>;
  if (result === null) {
    return <Note>There is no article at this address.</Note>;
  }

  const { article, markdown } = result;
  if (article.status === "importing") {
    return <Note>Reading {siteName(article.url)}…</Note>;
  }
  if (article.status === "failed") {
    return (
      <div role="alert">
        <h1 className="text-2xl font-semibold tracking-tight">
          Couldn't import this article
        </h1>
        <p className="mt-2 text-destructive">{article.error}</p>
        <p className="mt-4 break-all text-sm text-muted-foreground">
          {article.url}
        </p>
      </div>
    );
  }

  return (
    <article>
      <h1 className="text-balance text-3xl font-semibold tracking-tighter sm:text-5xl sm:leading-[1.05]">
        {article.title}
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
      <EpisodePanel article={article} />
      <details className="mt-10 border-t pt-4">
        <summary className="cursor-pointer rounded-sm text-sm font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
          Imported text
        </summary>
        <div className="prose prose-neutral mt-6 max-w-prose break-words font-serif text-lg dark:prose-invert prose-headings:font-sans prose-headings:tracking-tight">
          <Markdown>{markdown}</Markdown>
        </div>
      </details>
    </article>
  );
}

function Note({ children }: { children: ReactNode }) {
  return (
    <p role="status" className="text-muted-foreground">
      {children}
    </p>
  );
}
