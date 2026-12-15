/**
 * Langues du site (V1 : sans préfixe dans les adresses).
 * Ordre de choix : cookie `NEXT_LOCALE` (sélecteur ou langue du compte), puis l'en-tête
 * `Accept-Language` du navigateur, puis le français.
 */
export const LOCALES = ["fr", "en"] as const;
export type Locale = (typeof LOCALES)[number];
export const DEFAULT_LOCALE: Locale = "fr";

/** Cookie lu par le serveur (rendu, BFF) et écrit par le sélecteur de langue. */
export const LOCALE_COOKIE = "NEXT_LOCALE";
export const LOCALE_COOKIE_MAX_AGE = 365 * 86_400;

/** Locale Open Graph. */
export const OG_LOCALE: Record<Locale, string> = { fr: "fr_FR", en: "en_US" };

export function isLocale(v: unknown): v is Locale {
  return typeof v === "string" && (LOCALES as readonly string[]).includes(v);
}

/** Première langue prise en charge dans un en-tête `Accept-Language` (en tenant compte des poids q). */
export function negotiateLocale(acceptLanguage: string | null | undefined): Locale | null {
  if (!acceptLanguage) return null;
  const ranked = acceptLanguage
    .split(",")
    .map((part, i) => {
      const [tag, ...params] = part.trim().split(";");
      const q = params.map((p) => p.trim()).find((p) => p.startsWith("q="));
      const weight = q ? Number(q.slice(2)) : 1;
      return { lang: tag.trim().toLowerCase().split("-")[0], weight: Number.isFinite(weight) ? weight : 0, i };
    })
    .filter((x) => x.lang && x.weight > 0)
    .sort((a, b) => b.weight - a.weight || a.i - b.i);
  return ranked.map((x) => x.lang).find(isLocale) ?? null;
}

/** Langue d'une requête : cookie, puis navigateur, puis français. */
export function resolveLocale(cookieValue: string | null | undefined, acceptLanguage: string | null | undefined): Locale {
  if (isLocale(cookieValue)) return cookieValue;
  return negotiateLocale(acceptLanguage) ?? DEFAULT_LOCALE;
}

/** Valeur de l'en-tête `Accept-Language` envoyé à l'API pour une langue choisie. */
export function acceptLanguageFor(locale: Locale): string {
  return locale === "en" ? "en, fr;q=0.5" : "fr, en;q=0.5";
}

/** Cookie à poser côté navigateur (le sélecteur l'écrit avant `router.refresh()`). */
export function localeCookieString(locale: Locale, secure: boolean): string {
  return `${LOCALE_COOKIE}=${locale}; Path=/; Max-Age=${LOCALE_COOKIE_MAX_AGE}; SameSite=Lax${secure ? "; Secure" : ""}`;
}
