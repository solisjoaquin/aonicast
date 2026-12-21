import { Infer, v } from "convex/values";

/** How many episodes a blog can have while the app has no accounts. */
export const BLOG_EPISODE_LIMIT = 3;

export const episodeLanguage = v.union(
  v.literal("en"),
  v.literal("es"),
  v.literal("fr"),
  v.literal("de"),
);
export type EpisodeLanguage = Infer<typeof episodeLanguage>;

export const scriptTurn = v.object({
  speaker: v.union(v.literal("host"), v.literal("cohost")),
  text: v.string(),
});
export type ScriptTurn = Infer<typeof scriptTurn>;

type Speaker = { name: string; voiceId: string };

/**
 * The languages with two AssemblyAI voices recorded in that language. A voice
 * can speak other languages, but sounds worse in them.
 */
export const LANGUAGES: Record<
  EpisodeLanguage,
  {
    label: string;
    assemblyLanguage: string;
    host: Speaker;
    cohost: Speaker;
  }
> = {
  en: {
    label: "English",
    assemblyLanguage: "english",
    host: { name: "Darla", voiceId: "aai-darla" },
    cohost: { name: "Peter", voiceId: "aai-peter" },
  },
  es: {
    label: "Spanish",
    assemblyLanguage: "spanish",
    host: { name: "Malvina", voiceId: "aai-malvina" },
    cohost: { name: "Antonio", voiceId: "aai-antonioluis" },
  },
  fr: {
    label: "French",
    assemblyLanguage: "french",
    host: { name: "Donatien", voiceId: "aai-donatien" },
    cohost: { name: "Léonce", voiceId: "aai-leonce" },
  },
  de: {
    label: "German",
    assemblyLanguage: "german",
    host: { name: "Magdalena", voiceId: "aai-magdalena" },
    cohost: { name: "Horst", voiceId: "aai-horstpeter" },
  },
};

/** Maps a page's language tag, like "es-AR", to one we can record. */
export function toEpisodeLanguage(tag: string | undefined): EpisodeLanguage {
  const code = tag?.toLowerCase().split(/[-_]/)[0] ?? "";
  return code in LANGUAGES ? (code as EpisodeLanguage) : "en";
}
