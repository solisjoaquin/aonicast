import { Button } from "@/components/ui/button";
import { useState } from "react";

/** The line of HTML that puts an episode in a post. */
export function EmbedCode({
  episodeId,
  title,
}: {
  episodeId: string;
  title: string;
}) {
  const [theme, setTheme] = useState("light");
  const [copyState, setCopyState] = useState<"idle" | "copied" | "failed">(
    "idle",
  );
  const source = `${window.location.origin}/embed/${episodeId}?theme=${theme}`;
  const code = `<iframe src="${source}" title="${escapeAttribute(title)}" width="100%" height="300" style="border:0" loading="lazy"></iframe>`;

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopyState("copied");
    } catch {
      setCopyState("failed");
    }
  };

  return (
    <section aria-labelledby="embed-heading" className="mt-10 border-t pt-8">
      <h2 id="embed-heading" className="text-2xl font-semibold tracking-tight">
        Add it to your post
      </h2>
      <p className="mt-2 max-w-prose text-pretty text-muted-foreground">
        Paste this where the player should appear. It works anywhere that
        accepts HTML.
      </p>
      <pre className="mt-5 whitespace-pre-wrap break-all rounded-md border bg-muted/40 p-4 text-sm">
        <code>{code}</code>
      </pre>
      <div className="mt-4 flex flex-wrap items-center gap-x-6 gap-y-3 text-sm">
        <Button onClick={() => void copy()}>Copy code</Button>
        <label className="flex items-center gap-2 text-muted-foreground">
          Theme
          <select
            value={theme}
            onChange={(event) => {
              setTheme(event.target.value);
              setCopyState("idle");
            }}
            className="h-9 rounded-md border border-input bg-background px-2 text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <option value="light">Light</option>
            <option value="dark">Dark</option>
            <option value="system">Same as the reader's device</option>
          </select>
        </label>
        <p role="status" className="text-muted-foreground">
          {copyState === "copied" && "Copied"}
          {copyState === "failed" && "Couldn't copy. Select the code instead."}
        </p>
      </div>
    </section>
  );
}

function escapeAttribute(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/</g, "&lt;");
}
