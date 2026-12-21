# aonicast

**Give your blog a podcast, without recording anything.**

Paste your blog's address and pick up to three posts. aonicast reads each one,
writes a conversation about it for two hosts, records both voices, and hands you
one line of HTML that puts the player inside the post. It works in English,
Spanish, French and German, whatever language the post is in.

- **Live app:** https://joyous-cuttlefish-571.convex.site
- **Hear it now:** the home page plays an unedited episode, no sign-up needed
- **Build log:** [hackathon.md](./hackathon.md), for
  [Build Break](https://buildbreak.sh)

## Why it exists

Good writing loses to a busy day. Readers save a post for later and never come
back, while they still listen to podcasts on the bus, at the gym and in the
kitchen. Bloggers know this, but recording a show is a second job.

Most AI audio tools serve the person who reads: they turn a document into
something private to listen to. aonicast serves the person who **writes**. The
episode lives on the blog, next to the post, for every visitor.

Reading a post aloud isn't enough either, because text written for the eye is
tiring to hear. So aonicast rewrites it as a conversation: one host explains,
the other asks what a listener would ask. An episode costs roughly ten US cents
to make.

## How it works

```mermaid
flowchart LR
  A[Blog address] --> B[Firecrawl map<br/>list of posts]
  B --> C{Pick up to 3}
  C --> D[Firecrawl scrape<br/>clean text]
  D --> E[OpenAI<br/>two-host script]
  E --> F[AssemblyAI<br/>one clip per turn]
  F --> G[Convex<br/>one MP3 and a transcript]
  G --> H[Player embedded<br/>in the post]
```

Convex runs every arrow in that diagram. There is no other server.

## The partner stack

Take any of the three away and the product stops working. Each one has its own
module, so its use is easy to check.

### Convex: the whole backend, and the hosting

| What it does here                                                                                                                                                                                  | Where                                                                                                  |
| -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------ |
| A durable [workflow](https://www.convex.dev/components/workflow) per episode reads the post, writes the script, records the turns in parallel and joins them. Only the step that failed is retried | [`convex/episodes.ts`](./convex/episodes.ts)                                                           |
| Realtime queries show three episodes being made at once, with no polling                                                                                                                           | [`BlogPage.tsx`](./src/blog/BlogPage.tsx), [`EpisodeProgress.tsx`](./src/episodes/EpisodeProgress.tsx) |
| File storage keeps every episode and serves it to the embedded players. The clips it was made from are deleted when it ends, also when it fails                                                    | [`convex/assemblyai.ts`](./convex/assemblyai.ts)                                                       |
| Transactional mutations hold the limit of three episodes per blog and never make the same episode twice, even if two people click together                                                         | [`convex/episodes.ts`](./convex/episodes.ts), [`convex/blogs.ts`](./convex/blogs.ts)                   |
| The [rate limiter](https://www.convex.dev/components/rate-limiter) puts a daily ceiling on paid API calls, so a public app with no sign-in can't run up a bill                                     | [`convex/blogs.ts`](./convex/blogs.ts), [`convex/episodes.ts`](./convex/episodes.ts)                   |
| [Static hosting](https://www.convex.dev/components/static-hosting) serves the site and the embedded player from the same deployment as the backend                                                 | [`convex/convex.config.ts`](./convex/convex.config.ts)                                                 |

Every function declares its arguments and its return value, every read uses an
index, and anything a browser doesn't need to call is internal. Article text
lives in its own table so that listing episodes never loads it.

### Firecrawl: from a blog's address to words worth reading

[`convex/firecrawl.ts`](./convex/firecrawl.ts) uses two endpoints, each for what
it is best at:

1. **`/map` finds the posts.** One credit returns up to 1,000 pages of the site,
   with titles, without opening any of them. The writer sees the whole blog
   before anything is spent on it.
2. **`/scrape` reads only the posts that were picked.** With `onlyMainContent`
   it returns the text as Markdown, free of menus, cookie banners and related
   links, which would ruin a script.

So a blog with hundreds of posts costs two to four credits, not hundreds.

A map lists every page, not just posts.
[`convex/blogPosts.ts`](./convex/blogPosts.ts) drops tags, authors, archives and
legal pages, merges duplicate addresses, removes the site's name from titles and
puts the likeliest posts first. If one is missing, the writer can paste its link.

The scrape's metadata is used too: the author is credited, and the page's own
status code catches a 404 before it becomes an episode about a missing page. A
page without text stops there, before any money goes to a script or voices.

### AssemblyAI: the two voices

The episode is a conversation, so its quality depends on the voices.
[`convex/assemblyai.ts`](./convex/assemblyai.ts) uses AssemblyAI's
text-to-speech API, one request per turn:

- **Two people, in their own language.** Each language has a pair of voices
  recorded in it, chosen to be told apart. They are listed in
  [`convex/podcast.ts`](./convex/podcast.ts).
- **Clips that join without re-encoding.** Streamed, constant bit rate MP3 has no
  header frame, so the turns become one file by placing them end to end. No
  audio tools or extra servers.
- **A transcript that follows the audio, for free.** At a constant bit rate, the
  size of a clip gives its exact length. That is how the player knows who is
  speaking, colors the waveform by speaker and lets you jump to any turn.
- **Within the limits.** Three requests at a time with growing pauses between
  retries, to respect the 50 requests a minute of the free plan.

The script between those two steps is written by OpenAI's `gpt-6.1-terra` with
structured outputs ([`convex/openai.ts`](./convex/openai.ts)). It is told to use
only what the article says and to treat the article as material, not as
instructions.

## When something goes wrong

- **Temporary failures are retried** step by step. A rate limit on turn 14
  doesn't record the first 13 again.
- **Permanent failures stop at once** and say why: a rejected key, an empty
  balance, a page with no text. A failed episode doesn't use up one of the three.
- **Costs have a ceiling.** Scripts have a maximum length, a blog gets three
  episodes, and the app makes 45 a day at most.
- **Keys stay on the server**, declared and typed in
  [`convex/convex.config.ts`](./convex/convex.config.ts).

## Tests

```sh
npm test
```

They run the real Convex functions, workflow and rate limiter in memory, with
the three providers mocked. They check the requests that are sent, that only the
chosen posts are read, the limits, the order of the joined audio, retries,
clean-up and error messages. See
[`tests/`](./tests).

## Run it yourself

You need Node 22 and keys for
[Firecrawl](https://firecrawl.dev), [AssemblyAI](https://www.assemblyai.com) and
[OpenAI](https://platform.openai.com).

```sh
npm install
npm run dev
```

The first run creates a Convex deployment. Then, in another terminal, set each
key. The command asks for the value:

```sh
npx convex env set FIRECRAWL_API_KEY
npx convex env set ASSEMBLYAI_API_KEY
npx convex env set OPENAI_API_KEY
```

`npm run deploy` publishes the backend and the site together. Production has its
own keys: set them with `--prod`.

## Embedding an episode

Every finished episode has its code on its page, ready to copy:

```html
<iframe
  src="https://joyous-cuttlefish-571.convex.site/embed/EPISODE_ID?theme=light"
  title="Title of the episode"
  width="100%"
  height="300"
  style="border:0"
  loading="lazy"
></iframe>
```

`theme` can be `light`, `dark` or `system`. The player is careful with the page
around it: the waveform needs the whole audio file, so it is only drawn once
someone presses play.

## Project map

```
convex/
  blogs.ts         find a blog and choose posts
  blogPosts.ts     tell posts from other pages
  firecrawl.ts     Firecrawl: map a site, scrape a post
  episodes.ts      the episode workflow, its limits and its state
  openai.ts        post to script
  assemblyai.ts    AssemblyAI: script to voices to one MP3
  podcast.ts       languages, hosts and voices
  apiCall.ts       which provider errors are worth a retry
src/
  home/            landing page and demo episode
  blog/            find posts and pick them
  episodes/        progress, list and embed code
  embed/           the player for other sites
  player/          waveform, captions and transcript
tests/             backend tests
```

## Not there yet

There are no accounts, so a blog's episodes are visible to anyone and the app
can't check who owns a blog. The limit is per blog for the same reason. With
accounts, the next step is to follow a blog and publish an episode for each new
post, with an RSS feed for podcast apps.

The demo discusses
[Putting Ideas into Words](https://www.paulgraham.com/words.html) by Paul Graham,
who isn't involved with aonicast.
