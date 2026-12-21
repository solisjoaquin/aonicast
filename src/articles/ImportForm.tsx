import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useMutation } from "convex/react";
import { ConvexError } from "convex/values";
import { FormEvent, useState } from "react";
import { api } from "../../convex/_generated/api";
import { Id } from "../../convex/_generated/dataModel";

export function ImportForm({
  onImported,
}: {
  onImported: (articleId: Id<"articles">) => void;
}) {
  const importFromUrl = useMutation(api.articles.importFromUrl);
  const [url, setUrl] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const submit = async () => {
    setError(null);
    setIsSubmitting(true);
    try {
      onImported(await importFromUrl({ url }));
      setUrl("");
    } catch (error) {
      setError(
        error instanceof ConvexError && typeof error.data === "string"
          ? error.data
          : "The import couldn't start. Try again.",
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    void submit();
  };

  return (
    <form onSubmit={handleSubmit} className="mt-6 max-w-xl">
      <div className="flex flex-col gap-2 sm:flex-row">
        <Input
          value={url}
          onChange={(event) => setUrl(event.target.value)}
          placeholder="https://example.com/blog/post"
          aria-label="Blog post address"
          aria-invalid={error !== null}
          aria-describedby={error ? "import-error" : undefined}
          inputMode="url"
          autoCapitalize="none"
          autoComplete="off"
          spellCheck={false}
          className="h-11 text-base"
        />
        <Button
          type="submit"
          className="h-11 px-6"
          disabled={isSubmitting || url.trim() === ""}
        >
          Import article
        </Button>
      </div>
      {error && (
        <p
          id="import-error"
          role="alert"
          className="mt-2 text-sm text-red-700 dark:text-red-400"
        >
          {error}
        </p>
      )}
    </form>
  );
}
