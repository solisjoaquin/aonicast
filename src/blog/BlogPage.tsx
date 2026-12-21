import { PostPicker } from "@/blog/PostPicker";
import { Button } from "@/components/ui/button";
import { EpisodeRow } from "@/episodes/EpisodeRow";
import { messageOf } from "@/lib/errors";
import { Navigate } from "@/useRoute";
import { useMutation, useQuery } from "convex/react";
import { ReactNode, useState } from "react";
import { api } from "../../convex/_generated/api";
import { Doc } from "../../convex/_generated/dataModel";
import { BLOG_EPISODE_LIMIT } from "../../convex/podcast";

export function BlogPage({
  blogId,
  navigate,
}: {
  blogId: string;
  navigate: Navigate;
}) {
  const result = useQuery(api.blogs.get, { blogId });

  if (result === undefined) {
    return (
      <Page>
        <p role="status" className="text-muted-foreground">
          Loading…
        </p>
      </Page>
    );
  }
  if (result === null) {
    return (
      <Page>
        <p role="status" className="text-muted-foreground">
          There is no blog at this address.
        </p>
      </Page>
    );
  }

  const { blog, episodes, episodesLeft } = result;
  return (
    <Page>
      <h1 className="break-words text-3xl font-semibold tracking-tighter sm:text-5xl">
        {blog.key}
      </h1>

      {episodes.length > 0 && (
        <section aria-labelledby="episodes-heading" className="mt-10">
          <h2
            id="episodes-heading"
            className="text-2xl font-semibold tracking-tight"
          >
            Episodes
          </h2>
          <ul className="mt-5 divide-y border-y">
            {episodes.map((episode) => (
              <EpisodeRow
                key={episode._id}
                episode={episode}
                navigate={navigate}
              />
            ))}
          </ul>
        </section>
      )}

      {episodesLeft === 0 ? (
        <p className="mt-8 max-w-prose text-muted-foreground">
          This blog has its {BLOG_EPISODE_LIMIT} episodes, the limit while
          aonicast is a demo. Open one to listen and to get the code for your
          post.
        </p>
      ) : (
        <Posts
          blog={blog}
          episodesLeft={episodesLeft}
          doneUrls={episodes
            .filter(({ status }) => status !== "failed")
            .map(({ articleUrl }) => articleUrl)}
        />
      )}
    </Page>
  );
}

function Posts({
  blog,
  ...rest
}: {
  blog: Doc<"blogs">;
  episodesLeft: number;
  doneUrls: string[];
}) {
  if (blog.status === "finding") {
    return (
      <p role="status" className="mt-8 text-muted-foreground">
        Finding the posts on this blog…
      </p>
    );
  }
  if (blog.status === "failed") return <SearchFailed blog={blog} />;
  return <PostPicker blog={blog} {...rest} />;
}

function SearchFailed({ blog }: { blog: Doc<"blogs"> }) {
  const find = useMutation(api.blogs.find);
  const [error, setError] = useState(blog.error);
  const retry = async () => {
    try {
      await find({ address: blog.url });
    } catch (error) {
      setError(messageOf(error, "The search couldn't start. Try again."));
    }
  };
  return (
    <div className="mt-8">
      <p role="alert" className="text-destructive">
        {error}
      </p>
      <Button className="mt-4" onClick={() => void retry()}>
        Try again
      </Button>
    </div>
  );
}

function Page({ children }: { children: ReactNode }) {
  return <div className="container max-w-4xl py-12 sm:py-20">{children}</div>;
}
