import { ConvexError } from "convex/values";

/** The message of an error the backend meant to be shown, or a fallback. */
export function messageOf(error: unknown, fallback: string): string {
  return error instanceof ConvexError && typeof error.data === "string"
    ? error.data
    : fallback;
}
