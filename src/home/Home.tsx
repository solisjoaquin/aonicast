import { ArticleList } from "@/articles/ArticleList";
import { ImportForm } from "@/articles/ImportForm";
import { DEMO_EPISODE, DEMO_SOURCE } from "@/home/demoEpisode";
import { EpisodePlayer } from "@/player/EpisodePlayer";

const STEPS = [
  {
    title: "Read",
    text: "Firecrawl opens the page and returns the article as clean text, without the menus and ads around it.",
  },
  {
    title: "Write",
    text: "A language model turns the article into a script for two hosts, and is told to add no facts of its own.",
  },
  {
    title: "Record",
    text: "AssemblyAI gives each host a voice in the language you pick, one turn at a time.",
  },
];

export function Home({
  onOpenArticle,
}: {
  onOpenArticle: (id: string) => void;
}) {
  return (
    <>
      <section className="container pb-14 pt-16 sm:pb-20 sm:pt-28">
        <h1 className="max-w-4xl text-balance text-[2.5rem] font-semibold leading-[1.02] tracking-tighter sm:text-7xl">
          Turn a blog post into something people listen to
        </h1>
        <p className="mt-6 max-w-xl text-pretty text-lg text-muted-foreground">
          Paste a link. Two AI hosts talk the post through in about five
          minutes, in English, Spanish, French or German.
        </p>
        <ImportForm onImported={onOpenArticle} />
      </section>

      <section aria-labelledby="demo-heading" className="border-y bg-muted/40">
        <div className="container py-12 sm:py-16">
          <h2
            id="demo-heading"
            className="text-2xl font-semibold tracking-tight"
          >
            {DEMO_EPISODE.title}
          </h2>
          <p className="mb-8 mt-2 max-w-2xl text-pretty text-muted-foreground">
            An episode made with aonicast from{" "}
            <a
              href={DEMO_SOURCE.url}
              target="_blank"
              rel="noreferrer"
              className="text-foreground underline underline-offset-4"
            >
              {DEMO_SOURCE.title}
            </a>{" "}
            by {DEMO_SOURCE.author}. Script and voices are AI, and the author
            isn't involved.
          </p>
          <EpisodePlayer episode={DEMO_EPISODE} />
        </div>
      </section>

      <section
        aria-labelledby="steps-heading"
        className="container py-16 sm:py-24"
      >
        <h2
          id="steps-heading"
          className="text-2xl font-semibold tracking-tight"
        >
          From link to episode
        </h2>
        <ol className="mt-8 grid gap-8 sm:grid-cols-3 sm:gap-10">
          {STEPS.map(({ title, text }) => (
            <li key={title} className="border-t border-foreground pt-4">
              <h3 className="font-medium">{title}</h3>
              <p className="mt-2 text-pretty text-muted-foreground">{text}</p>
            </li>
          ))}
        </ol>
        <p className="mt-10 max-w-2xl text-pretty text-muted-foreground">
          Convex runs all three, retries a step that fails, stores the audio and
          shows you the progress live.
        </p>
      </section>

      <ArticleList onOpen={onOpenArticle} />
    </>
  );
}
