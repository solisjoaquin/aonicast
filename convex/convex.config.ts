import rateLimiter from "@convex-dev/rate-limiter/convex.config.js";
import staticHosting from "@convex-dev/static-hosting/convex.config";
import workflow from "@convex-dev/workflow/convex.config.js";
import { defineApp } from "convex/server";
import { v } from "convex/values";

const app = defineApp({
  // Static hosting serves the site at the root, so HTTP routes move to /api.
  httpPrefix: "/api",
  env: {
    // Optional so the app deploys before the keys are set. Imports and episodes
    // fail with a clear message until they are.
    FIRECRAWL_API_KEY: v.optional(v.string()),
    ASSEMBLYAI_API_KEY: v.optional(v.string()),
    OPENAI_API_KEY: v.optional(v.string()),
  },
});

app.use(rateLimiter);
app.use(workflow);
app.use(staticHosting, { httpPrefix: "/" });

export default app;
