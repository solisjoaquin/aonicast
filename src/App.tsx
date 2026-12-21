import { ArticleList } from "@/articles/ArticleList";
import { ArticleReader } from "@/articles/ArticleReader";
import { ImportForm } from "@/articles/ImportForm";
import { Layout } from "@/Layout";
import { useState } from "react";
import { Id } from "../convex/_generated/dataModel";

export default function App() {
  const [selectedId, setSelectedId] = useState<Id<"articles"> | null>(null);
  return (
    <Layout>
      <section className="border-b">
        <div className="container py-10 md:py-14">
          <h1 className="max-w-2xl text-balance text-3xl font-semibold tracking-tight md:text-4xl">
            Turn a blog post into something people listen to.
          </h1>
          <p className="mt-3 max-w-xl text-muted-foreground">
            Paste a link and aonicast pulls out the article, ready to become an
            episode.
          </p>
          <ImportForm onImported={setSelectedId} />
        </div>
      </section>
      <div className="container grid gap-8 py-8 md:grid-cols-[18rem_minmax(0,1fr)] md:gap-12">
        <ArticleList selectedId={selectedId} onSelect={setSelectedId} />
        <ArticleReader articleId={selectedId} />
      </div>
    </Layout>
  );
}
