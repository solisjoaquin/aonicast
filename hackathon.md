# Hackathon log

- **Project:** aonicast
- **Event:** Build Break
- **What it does:** Gives a blog a podcast: paste its address, pick up to three posts, and get a five-minute conversation between two AI hosts about each one, with a player to embed in the post.
- **Live app:** https://joyous-cuttlefish-571.convex.site
- **Repo:** https://github.com/solisjoaquin/aonicast
- **Frontend:** Convex static hosting
- **Convex deployment:** https://joyous-cuttlefish-571.convex.cloud
- **Components:** @convex-dev/rate-limiter, @convex-dev/workflow, @convex-dev/static-hosting
- **Partner stack:** convex, firecrawl, assemblyai
- **Convex features:** schema, tables, indexes, queries, mutations, actions, scheduled functions, file storage, realtime queries
- **Auth:** none
- **AI models:** gpt-6.1-terra (OpenAI), AssemblyAI text-to-speech (default model)
- **Started:** 2026-12-21T05:23:27Z
- **Last updated:** 2026-12-21T07:13:49Z

## Partner evidence

- **Convex:** schema, realtime queries, durable episode workflow, file storage for audio, rate limiting, static hosting (`convex/schema.ts`, `convex/episodes.ts`, `convex/articles.ts`, `convex/convex.config.ts`)
- **Firecrawl:** map lists a blog's posts and scrape reads the ones that are picked (`convex/firecrawl.ts`, `convex/blogPosts.ts`)
- **AssemblyAI:** text-to-speech records both hosts of each episode (`convex/assemblyai.ts`, `convex/podcast.ts`)

## Log

### 2026-12-21
Scaffolded aonicast from the `react-vite-shadcn` Convex template. The code is
still the template's chat demo; no blog import or podcast generation exists yet.
No Git history, so this entry is dated from file times. Convex features: schema,
query, mutation, realtime query (`convex/schema.ts`, `convex/messages.ts`,
`src/Chat/Chat.tsx`).

### 2026-12-21
Replaced the template chat with article import. Paste a blog post URL and the
app fetches the article through Firecrawl, then shows its status live and the
text when it is ready. Repeat URLs reuse the saved article, failed imports can be
retried, and imports are rate limited. Checked with mocked Firecrawl responses;
not yet run against a live Convex deployment. Convex features: indexes,
scheduled functions, actions, registered component (`convex/articles.ts`,
`convex/firecrawl.ts`, `convex/schema.ts`, `src/articles/`).

### 2026-12-21 - abbaf83
Deployed the article import app to Convex, with the frontend served by the static
hosting component. Added a shared daily import limit so the public app can't
drain the Firecrawl credits (`convex/convex.config.ts`, `convex/articles.ts`).

### 2026-12-21 - 1b7724c
Added podcast episodes. Pick a language and a durable workflow writes a two-host
script from the article, records each turn with AssemblyAI voices, and joins the
clips into one MP3 with a transcript. Progress updates live, failed steps retry,
and episodes are rate limited. Convex features: workflow component, actions,
file storage (`convex/episodes.ts`, `convex/assemblyai.ts`,
`src/episodes/EpisodePanel.tsx`).

### 2026-12-21 - fd5a83a
Moved script writing to OpenAI and made the first full episodes on the dev
deployment. Redesigned the site and replaced the browser's audio player with one
that colors the waveform by speaker, shows live captions and jumps to any turn.
The home page plays a real episode as a demo, and each article has its own link.
Added backend tests that run the workflow with mocked providers
(`convex/openai.ts`, `src/player/`, `src/home/`, `tests/`).

### 2026-12-21 - 4cf237e
Turned the app into a tool for people who write blogs. Paste a blog's address
and Firecrawl's map lists its posts; pick up to three and each becomes an
episode, with live progress. Reading the post is now a step of the workflow, so
only chosen posts are scraped. Every episode has a player to embed in the post.
Limits are three episodes per blog and 45 a day. Deployed to production, where
the site and its demo episode play; the backend flow is covered by tests with
mocked providers (`convex/blogs.ts`, `convex/blogPosts.ts`, `src/blog/`,
`src/embed/`, `tests/`).
