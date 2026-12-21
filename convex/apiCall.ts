import { v } from "convex/values";

/**
 * A failure that a retry can't fix, with a message to show in the app. Anything
 * else is thrown, so the workflow retries the step.
 */
export class PermanentError extends Error {}

export const stepResult = v.object({ error: v.union(v.string(), v.null()) });

export async function asStepResult(run: () => Promise<void>) {
  try {
    await run();
    return { error: null };
  } catch (error) {
    if (!(error instanceof PermanentError)) throw error;
    return { error: error.message };
  }
}

/** Posts JSON to a provider and returns the response if it succeeded. */
export async function callProvider(
  provider: string,
  request: { url: string; authorization: string; body: object },
): Promise<Response> {
  const response = await fetch(request.url, {
    method: "POST",
    headers: {
      Authorization: request.authorization,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(request.body),
    signal: AbortSignal.timeout(180_000),
  });
  if (response.ok) return response;

  const { status } = response;
  const details = await response.text();
  console.error(`${provider} responded`, status, details);
  const { type, reason } = parseError(details);
  if (status === 401) {
    throw new PermanentError(`${provider} rejected the API key.`);
  }
  // OpenAI reports an empty balance or a spend limit as a 429.
  if (status === 402 || type === "insufficient_quota") {
    throw new PermanentError(
      `The ${provider} account is out of credits or over its spend limit.`,
    );
  }
  if (status >= 400 && status < 500 && status !== 408 && status !== 429) {
    throw new PermanentError(
      `${provider} refused the request (${status}): ${reason}`,
    );
  }
  throw new Error(`${provider} responded ${status}`);
}

/** Reads an error body, with the reason short enough to show in the app. */
function parseError(details: string): { type?: string; reason: string } {
  type ErrorBody = {
    message?: string;
    error?: string | { message?: string; type?: string };
  };
  let body: ErrorBody = {};
  try {
    body = JSON.parse(details) as ErrorBody;
  } catch {
    // Not JSON: show the text as it came.
  }
  const { message, type } =
    typeof body.error === "object"
      ? body.error
      : { message: body.message ?? body.error, type: undefined };
  return {
    type,
    reason: (message || details || "no reason given").slice(0, 300),
  };
}
