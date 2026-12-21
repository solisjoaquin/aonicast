import { BlogForm } from "@/blog/BlogForm";
import { EpisodeRow } from "@/episodes/EpisodeRow";
import { DEMO_EPISODE, DEMO_SOURCE } from "@/home/demoEpisode";
import { EpisodePlayer } from "@/player/EpisodePlayer";
import { Navigate } from "@/useRoute";
import { useQuery } from "convex/react";
import { api } from "../../convex/_generated/api";

const STEPS = [
  {
    title: "Find",
    text: "Firecrawl maps your blog and lists its posts. You pick up to three.",
  },
  {
    title: "Write",
    text: "Each post is read in full and rewritten as a conversation for two hosts, told to add no facts of its own.",
  },
  {
    title: "Record",
    text: "AssemblyAI gives each host a voice in the language you choose.",
  },
  {
    title: "Embed",
    text: "Paste one line of HTML into the post, and readers can listen right there.",
  },
];

export function Home({ navigate }: { navigate: Navigate }) {
  return (
    <>
      <section className="container pb-14 pt-16 sm:pb-20 sm:pt-28">
        <h1 className="max-w-4xl text-balance text-[2.5rem] font-semibold leading-[1.02] tracking-tighter sm:text-7xl">
          Give your blog a podcast
        </h1>
        <p className="mt-6 max-w-xl text-pretty text-lg text-muted-foreground">
          Paste your blog's address and pick up to three posts. Each one becomes
          a five-minute conversation between two AI hosts, ready to embed where
          your readers already are.
        </p>
        <BlogForm onFound={(id) => navigate({ page: "blog", id })} />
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
            What a reader would hear. aonicast made this from{" "}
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
          From blog to podcast
        </h2>
        <ol className="mt-8 grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
          {STEPS.map(({ title, text }) => (
            <li key={title} className="border-t border-foreground pt-4">
              <h3 className="font-medium">{title}</h3>
              <p className="mt-2 text-pretty text-muted-foreground">{text}</p>
            </li>
          ))}
        </ol>
        <p className="mt-10 max-w-2xl text-pretty text-muted-foreground">
          Convex runs every step, retries one that fails, keeps the audio and
          shows you the progress live.
        </p>
      </section>

      <RecentEpisodes navigate={navigate} />
    </>
  );
}

/** Renders nothing until there is at least one episode. */
function RecentEpisodes({ navigate }: { navigate: Navigate }) {
  const episodes = useQuery(api.episodes.listRecent);
  if (!episodes?.length) return null;
  return (
    <section
      aria-labelledby="recent-heading"
      className="container pb-20 sm:pb-28"
    >
      <h2 id="recent-heading" className="text-2xl font-semibold tracking-tight">
        Latest episodes
      </h2>
      <ul className="mt-6 divide-y border-y">
        {episodes.map((episode) => (
          <EpisodeRow
            key={episode._id}
            episode={episode}
            navigate={navigate}
            showSite
          />
        ))}
      </ul>
    </section>
  );
}
