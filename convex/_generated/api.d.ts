/* eslint-disable */
/**
 * Generated `api` utility.
 *
 * THIS CODE IS AUTOMATICALLY GENERATED.
 *
 * To regenerate, run `npx convex dev`.
 * @module
 */

import type * as apiCall from "../apiCall.js";
import type * as articleText from "../articleText.js";
import type * as articles from "../articles.js";
import type * as assemblyai from "../assemblyai.js";
import type * as blogPosts from "../blogPosts.js";
import type * as blogs from "../blogs.js";
import type * as episodes from "../episodes.js";
import type * as firecrawl from "../firecrawl.js";
import type * as openai from "../openai.js";
import type * as podcast from "../podcast.js";

import type {
  ApiFromModules,
  FilterApi,
  FunctionReference,
} from "convex/server";

declare const fullApi: ApiFromModules<{
  apiCall: typeof apiCall;
  articleText: typeof articleText;
  articles: typeof articles;
  assemblyai: typeof assemblyai;
  blogPosts: typeof blogPosts;
  blogs: typeof blogs;
  episodes: typeof episodes;
  firecrawl: typeof firecrawl;
  openai: typeof openai;
  podcast: typeof podcast;
}>;

/**
 * A utility for referencing Convex functions in your app's public API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = api.myModule.myFunction;
 * ```
 */
export declare const api: FilterApi<
  typeof fullApi,
  FunctionReference<any, "public">
>;

/**
 * A utility for referencing Convex functions in your app's internal API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = internal.myModule.myFunction;
 * ```
 */
export declare const internal: FilterApi<
  typeof fullApi,
  FunctionReference<any, "internal">
>;

export declare const components: {
  rateLimiter: import("@convex-dev/rate-limiter/_generated/component.js").ComponentApi<"rateLimiter">;
  workflow: import("@convex-dev/workflow/_generated/component.js").ComponentApi<"workflow">;
  staticHosting: import("@convex-dev/static-hosting/_generated/component.js").ComponentApi<"staticHosting">;
};
