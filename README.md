# aonicast

**Paste a link to a blog post and get a five-minute podcast about it.**

aonicast reads the post, writes a conversation about it for two hosts, records
both voices and plays the result with a transcript that follows the audio. It
works in English, Spanish, French and German, whatever language the post is in.

- **Live app:** https://joyous-cuttlefish-571.convex.site
- **Hear it now:** the home page plays an unedited episode, no sign-up or
  import needed
- **Build log:** [hackathon.md](./hackathon.md), for
  [Build Break](https://buildbreak.sh)

## Why it exists

Good writing loses to a busy day. People save articles to read later and never
do, while they still listen to podcasts on the bus, at the gym and in the
kitchen. Reading a post aloud doesn't fix that, because text written for the eye
is tiring to hear. aonicast rewrites it as a conversation: one host explains,
the other asks what a listener would ask.

For a blog, that is a second way to reach readers from work already done, at
roughly ten US cents an episode.

## How an episode is made

```mermaid
flowchart LR
  A[Blog post URL] --> B[Firecrawl<br/>clean article text]
  B --> C[OpenAI<br/>two-host script]
  C --> D[AssemblyAI<br/>one clip per turn]
  D --> E[Convex<br/>joined MP3 and transcript]
  E --> F[Player updates live]
```

Convex runs every arrow in that diagram. There is no other server.

## The partner stack

Take any of the three away and the product stops working. Each one has its own
module, so its use is easy to check.

### Convex: the whole backend, and the hosting

| What it does here                                                                                                                                                      | Where                                                                                                      |
| ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------- |
| A durable [workflow](https://www.convex.dev/components/workflow) writes the script, records the turns in parallel and joins them. Only the step that failed is retried | [`convex/episodes.ts`](./convex/episodes.ts)                                                               |
| Realtime queries show an import or a recording as it happens, with no polling                                                                                          | [`EpisodePanel.tsx`](./src/episodes/EpisodePanel.tsx), [`ArticlePage.tsx`](./src/articles/ArticlePage.tsx) |
| File storage keeps every episode. The clips it was made from are deleted when it ends, also when it fails                                                              | [`convex/assemblyai.ts`](./convex/assemblyai.ts)                                                           |
| The [rate limiter](https://www.convex.dev/components/rate-limiter) puts a daily ceiling on paid API calls, so a public app with no sign-in can't run up a bill         | [`convex/articles.ts`](./convex/articles.ts), [`convex/episodes.ts`](./convex/episodes.ts)                 |
| Transactional mutations make sure one URL is imported once, and one article has one episode per language, even if two people click together                            | [`convex/articles.ts`](./convex/articles.ts), [`convex/episodes.ts`](./convex/episodes.ts)                 |
| [Static hosting](https://www.convex.dev/components/static-hosting) serves the site from the same deployment as the backend                                             | [`convex/convex.config.ts`](./convex/convex.config.ts)                                                     |

Every function declares its arguments and its return value, every read uses an
index, and anything a browser doesn't need to call is internal. Article text
lives in its own table so that listing articles never loads it.

### Firecrawl: from any web page to words worth reading

Blogs have no common format, and a script written from menus, cookie banners and
related links would be useless. [`convex/firecrawl.ts`](./convex/firecrawl.ts)
calls Firecrawl's v2 `/scrape` endpoint with `onlyMainContent` and gets the
article as Markdown, plus the metadata the app builds on:

- the **title** and **author** credit the source on the article's page
- the **language** picks the default language of the episode
- the page's own **status code** catches a 404 that would otherwise be turned
  into a podcast about a missing page

[`convex/articleText.ts`](./convex/articleText.ts) then removes images and
repeated titles, and a page without an article is rejected before any money is
spent on a script or voices.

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
  balance, a page with no article.
- **Costs have a ceiling.** Scripts have a maximum length, and imports and
  episodes have limits per minute and per day (100 and 20).
- **Keys stay on the server**, declared and typed in
  [`convex/convex.config.ts`](./convex/convex.config.ts).

## Tests

```sh
npm test
```

They run the real Convex functions, workflow and rate limiter in memory, with
the three providers mocked. They check the requests that are sent, the order of
the joined audio, retries, clean-up and error messages. See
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

## Project map

```
convex/
  articles.ts      import, list and read articles
  firecrawl.ts     Firecrawl: page to article
  episodes.ts      the episode workflow, its limits and its state
  openai.ts        article to script
  assemblyai.ts    AssemblyAI: script to voices to one MP3
  podcast.ts       languages, hosts and voices
  apiCall.ts       which provider errors are worth a retry
src/
  home/            landing page and demo episode
  articles/        import form and article page
  episodes/        generate an episode and follow its progress
  player/          waveform, captions and transcript
tests/             backend tests
```

## Not there yet

There is no sign-in, so imports and episodes are visible to everyone who opens
the app. Episodes can't be regenerated, and there is no RSS feed to follow them
in a podcast app.

The demo discusses
[Putting Ideas into Words](https://www.paulgraham.com/words.html) by Paul Graham,
who isn't involved with aonicast.
