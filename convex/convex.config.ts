import rateLimiter from "@convex-dev/rate-limiter/convex.config.js";
import staticHosting from "@convex-dev/static-hosting/convex.config";
import { defineApp } from "convex/server";
import { v } from "convex/values";

const app = defineApp({
  // Static hosting serves the site at the root, so HTTP routes move to /api.
  httpPrefix: "/api",
  env: {
    // Optional so the app deploys before the key is set. Imports fail with a
    // clear message until it is.
    FIRECRAWL_API_KEY: v.optional(v.string()),
  },
});

app.use(rateLimiter);
app.use(staticHosting, { httpPrefix: "/" });

export default app;
