# Hackathon log

- **Project:** aonicast
- **Event:** Build Break
- **What it does:** Imports a blog post from its URL and shows the extracted article. Planned next: turn that article into a podcast episode.
- **Live app:** not deployed
- **Repo:** none
- **Frontend:** not deployed
- **Convex deployment:** not deployed
- **Components:** @convex-dev/rate-limiter
- **Partner stack:** convex, firecrawl
- **Convex features:** schema, tables, indexes, queries, mutations, actions, scheduled functions, realtime queries
- **Auth:** none
- **AI models:** none
- **Started:** 2026-12-21T05:23:27Z
- **Last updated:** 2026-12-21T05:29:00Z

## Partner evidence

- **Convex:** article schema, queries, mutations, scheduled import action, rate limiting (`convex/schema.ts`, `convex/articles.ts`, `convex/convex.config.ts`)
- **Firecrawl:** extracts article text and metadata from a blog post URL (`convex/firecrawl.ts`)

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
