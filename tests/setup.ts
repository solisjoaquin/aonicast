import { register as registerRateLimiter } from "@convex-dev/rate-limiter/test";
import { register as registerWorkflow } from "@convex-dev/workflow/test";
import { convexTest } from "convex-test";
import { vi } from "vitest";
import schema from "../convex/schema";

const modules = import.meta.glob("../convex/**/!(*.*.*)*.*s");

/** An in-memory Convex backend with the app's functions and components. */
export function createBackend() {
  const backend = convexTest(schema, modules);
  registerRateLimiter(backend);
  registerWorkflow(backend);
  return backend;
}

export type Backend = ReturnType<typeof createBackend>;

/** Runs scheduled functions and workflows until nothing is left to do. */
export async function settle(backend: Backend) {
  await backend.finishAllScheduledFunctions(vi.runAllTimers);
}

export type ApiRequest = {
  url: string;
  authorization: string;
  body: Record<string, unknown>;
};

/** Replaces `fetch`, so no test reaches a real provider. */
export function mockProviders(respond: (request: ApiRequest) => Response) {
  const requests: ApiRequest[] = [];
  vi.stubGlobal("fetch", (url: string, init: RequestInit) => {
    const request = {
      url,
      authorization: new Headers(init.headers).get("Authorization") ?? "",
      body: JSON.parse(init.body as string) as Record<string, unknown>,
    };
    requests.push(request);
    return Promise.resolve(respond(request));
  });
  return requests;
}

export const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status });
