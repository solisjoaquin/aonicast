import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { LanguageSelect } from "@/episodes/LanguageSelect";
import { messageOf } from "@/lib/errors";
import { cn } from "@/lib/utils";
import { useMutation, useQuery } from "convex/react";
import { useState } from "react";
import { api } from "../../convex/_generated/api";
import { Doc } from "../../convex/_generated/dataModel";
import { normalizeArticleUrl } from "../../convex/articleText";
import { isOnBlog, Post } from "../../convex/blogPosts";
import { toEpisodeLanguage } from "../../convex/podcast";

export function PostPicker({
  blog,
  episodesLeft,
  doneUrls,
}: {
  blog: Doc<"blogs">;
  episodesLeft: number;
  /** Posts that have an episode already. */
  doneUrls: string[];
}) {
  const posts = useQuery(api.blogs.listPosts, { blogId: blog._id });
  const makeEpisodes = useMutation(api.blogs.makeEpisodes);
  const [search, setSearch] = useState("");
  const [chosen, setChosen] = useState<Post[]>([]);
  const [language, setLanguage] = useState(() =>
    // The blog's language isn't known until a post is read.
    toEpisodeLanguage(navigator.language),
  );
  const [error, setError] = useState<string | null>(null);
  const [isStarting, setIsStarting] = useState(false);

  if (posts === undefined) {
    return (
      <p role="status" className="mt-8 text-muted-foreground">
        Loading…
      </p>
    );
  }

  const isChosen = (post: Post) => chosen.some(({ url }) => url === post.url);
  const toggle = (post: Post) =>
    setChosen(
      isChosen(post)
        ? chosen.filter(({ url }) => url !== post.url)
        : [...chosen, post],
    );
  // Posts stay in view once chosen, whatever is searched for next.
  const others = findPosts(posts, search, blog.key).filter(
    (post) => !isChosen(post) && !doneUrls.includes(post.url),
  );

  const start = async () => {
    setError(null);
    setIsStarting(true);
    try {
      const urls = chosen.map(({ url }) => url);
      await makeEpisodes({ blogId: blog._id, urls, language });
      setChosen([]);
      setSearch("");
      window.scrollTo(0, 0);
    } catch (error) {
      setError(messageOf(error, "The episodes couldn't start. Try again."));
    } finally {
      setIsStarting(false);
    }
  };

  const isFull = chosen.length >= episodesLeft;
  return (
    <section aria-labelledby="posts-heading" className="mt-10">
      <h2 id="posts-heading" className="text-2xl font-semibold tracking-tight">
        {episodesLeft === 1
          ? "Pick a post"
          : `Pick up to ${episodesLeft} posts`}
      </h2>
      <p className="mt-2 max-w-prose text-pretty text-muted-foreground">
        {posts.length > 0
          ? `Firecrawl found ${posts.length} on this blog. If one is missing, paste its link.`
          : "No posts turned up on this blog. Paste the link of one to use it."}{" "}
        Choose posts you wrote or have permission to use.
      </p>
      <Input
        type="search"
        value={search}
        onChange={(event) => setSearch(event.target.value)}
        placeholder="Search by title or paste a link"
        aria-label="Search by title or paste a link"
        className="mt-6 h-11 text-base"
      />
      <ul className="mt-3 max-h-[28rem] divide-y overflow-y-auto border-y">
        {[...chosen, ...others].map((post) => {
          const checked = isChosen(post);
          const disabled = !checked && isFull;
          return (
            <li key={post.url}>
              <label
                className={cn(
                  "flex items-baseline gap-3 px-1 py-3",
                  disabled
                    ? "text-muted-foreground"
                    : "cursor-pointer hover:bg-muted",
                )}
              >
                <input
                  type="checkbox"
                  checked={checked}
                  disabled={disabled}
                  onChange={() => toggle(post)}
                  className="h-4 w-4 shrink-0 translate-y-0.5 accent-foreground"
                />
                <span className="min-w-0">
                  <span className="block break-words font-medium">
                    {post.title}
                  </span>
                  <span className="block truncate text-sm text-muted-foreground">
                    {new URL(post.url).pathname}
                  </span>
                </span>
              </label>
            </li>
          );
        })}
        {others.length === 0 && search !== "" && (
          <li className="px-1 py-3 text-muted-foreground">
            No post matches. A pasted link has to be from {blog.key}.
          </li>
        )}
      </ul>

      <div className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-4">
        <Button
          className="h-11 px-6"
          disabled={chosen.length === 0 || isStarting}
          onClick={() => void start()}
        >
          {chosen.length > 1
            ? `Make ${chosen.length} episodes`
            : "Make episode"}
        </Button>
        <LanguageSelect value={language} onChange={setLanguage} />
        <p role="status" className="text-sm text-muted-foreground">
          {chosen.length} of {episodesLeft} picked
        </p>
      </div>
      {error && (
        <p role="alert" className="mt-4 text-sm text-destructive">
          {error}
        </p>
      )}
    </section>
  );
}

/** The posts that match a search. A link to the blog always matches itself. */
function findPosts(posts: Post[], search: string, blogKey: string): Post[] {
  const text = search.trim().toLowerCase();
  if (text === "") return posts;
  const matches = posts.filter(
    ({ url, title }) =>
      title.toLowerCase().includes(text) || url.toLowerCase().includes(text),
  );
  const link = text.includes("/") ? normalizeArticleUrl(search) : null;
  if (matches.length > 0 || link === null || !isOnBlog(link, blogKey)) {
    return matches;
  }
  return [{ url: link, title: link }];
}
