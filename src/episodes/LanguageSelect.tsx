import { useId } from "react";
import { EpisodeLanguage, LANGUAGES } from "../../convex/podcast";

const LANGUAGE_CODES = Object.keys(LANGUAGES) as EpisodeLanguage[];

export function LanguageSelect({
  value,
  onChange,
}: {
  value: EpisodeLanguage;
  onChange: (language: EpisodeLanguage) => void;
}) {
  const id = useId();
  return (
    <div className="flex items-center gap-2 text-sm">
      <label htmlFor={id} className="text-muted-foreground">
        Language
      </label>
      <select
        id={id}
        value={value}
        onChange={(event) => onChange(event.target.value as EpisodeLanguage)}
        className="h-9 rounded-md border border-input bg-background px-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        {LANGUAGE_CODES.map((code) => (
          <option key={code} value={code}>
            {LANGUAGES[code].label}
          </option>
        ))}
      </select>
    </div>
  );
}
