import type { ContentLanguage } from "./types";

/** Paramètre d'adresse du filtre de langue du contenu (`?language=fr|en`, absent = toutes). */
export const CONTENT_LANGUAGE_PARAM = "language";

/** Valeur valide du filtre, ou undefined (toutes les langues). */
export function parseContentLanguage(v: string | string[] | undefined | null): ContentLanguage | undefined {
  const s = Array.isArray(v) ? v[0] : v;
  return s === "fr" || s === "en" ? s : undefined;
}
