import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { messageOf } from "@/lib/errors";
import { useMutation } from "convex/react";
import { FormEvent, useState } from "react";
import { api } from "../../convex/_generated/api";

export function BlogForm({ onFound }: { onFound: (blogId: string) => void }) {
  const find = useMutation(api.blogs.find);
  const [address, setAddress] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const submit = async () => {
    setError(null);
    setIsSubmitting(true);
    try {
      onFound(await find({ address }));
    } catch (error) {
      setError(messageOf(error, "The search couldn't start. Try again."));
      setIsSubmitting(false);
    }
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    void submit();
  };

  return (
    <form onSubmit={handleSubmit} className="mt-8 max-w-xl">
      <div className="flex flex-col gap-2 sm:flex-row">
        <Input
          value={address}
          onChange={(event) => setAddress(event.target.value)}
          placeholder="yourblog.com"
          aria-label="Your blog's address"
          aria-invalid={error !== null}
          aria-describedby={error ? "blog-error" : undefined}
          inputMode="url"
          autoCapitalize="none"
          autoComplete="off"
          spellCheck={false}
          className="h-11 text-base"
        />
        <Button
          type="submit"
          className="h-11 px-6"
          disabled={isSubmitting || address.trim() === ""}
        >
          Find my posts
        </Button>
      </div>
      {error && (
        <p
          id="blog-error"
          role="alert"
          className="mt-2 text-sm text-destructive"
        >
          {error}
        </p>
      )}
    </form>
  );
}
