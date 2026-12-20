/**
 * Graine de visite : ordre aléatoire des messages de découverte, différent à chaque visite et
 * stable pendant celle-ci (pagination, retour sur une page, changement d'onglet : même ordre).
 *
 * - Une visite = une graine tirée au hasard, gardée dans un cookie de session `ecl_visit` dont la
 *   durée (30 min) est renouvelée à chaque page ouverte : 30 min sans ouvrir de page, la graine
 *   expire et la visite suivante en tire une nouvelle.
 * - Le proxy (src/proxy.ts) pose le cookie et transmet la graine au rendu serveur par l'en-tête
 *   `x-visit-seed` (même au tout premier chargement) ; le navigateur la relit dans le cookie pour
 *   les appels du BFF. Même format que le paramètre `seed` de l'API (1 à 64 lettres, chiffres, - et _).
 */

export const VISIT_COOKIE = "ecl_visit";
export const VISIT_HEADER = "x-visit-seed";
/** Inactivité au bout de laquelle une nouvelle visite commence. */
export const VISIT_IDLE_MS = 30 * 60 * 1000;
export const VISIT_MAX_AGE_S = VISIT_IDLE_MS / 1000;

const SEED_RE = /^[A-Za-z0-9_-]{1,64}$/;
const ALPHABET = "abcdefghijklmnopqrstuvwxyz0123456789";

export const isVisitSeed = (v: unknown): v is string => typeof v === "string" && SEED_RE.test(v);

/** Nouvelle graine (12 caractères) ; `rand` injectable pour les tests. */
export function newVisitSeed(rand: () => number = Math.random): string {
  return Array.from({ length: 12 }, () => ALPHABET[Math.floor(rand() * ALPHABET.length)]).join("");
}

/** Graine de la visite en cours : celle du cookie si elle est valide, sinon une nouvelle. */
export function resolveVisitSeed(cookie: string | undefined | null, rand: () => number = Math.random): { seed: string; isNew: boolean } {
  return isVisitSeed(cookie) ? { seed: cookie, isNew: false } : { seed: newVisitSeed(rand), isNew: true };
}

/** Lit la graine dans une chaîne de cookies (`document.cookie`). */
export function seedFromCookieString(cookies: string): string | null {
  const m = new RegExp(`(?:^|;\\s*)${VISIT_COOKIE}=([^;]+)`).exec(cookies);
  return m && isVisitSeed(m[1]) ? m[1] : null;
}

/** Sous-graine propre à une liste (« courts », « églises »…) : deux listes d'une page ne se suivent pas dans le même ordre. */
export const subSeed = (seed: string, name: string) => `${seed}-${name}`.slice(0, 64);

/**
 * Décalage circulaire déterminé par la graine : l'ordre relatif est conservé, seul l'élément de
 * départ change (bandeau « À la une » : l'ordre choisi par l'équipe reste celui du défilement).
 */
export function rotateBySeed<T>(items: readonly T[], seed: string): T[] {
  if (items.length < 2) return [...items];
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) h = Math.imul(h ^ seed.charCodeAt(i), 16777619);
  const start = (h >>> 0) % items.length;
  return [...items.slice(start), ...items.slice(0, start)];
}

/**
 * Mélange déterminé par la graine (Fisher-Yates) : ordre aléatoire, mais le même pour toute la
 * visite (rendu serveur et navigateur identiques, onglets qui ne bougent pas en cours de visite).
 */
export function shuffleBySeed<T>(items: readonly T[], seed: string): T[] {
  const out = [...items];
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) h = Math.imul(h ^ seed.charCodeAt(i), 16777619);
  // mulberry32
  let a = h >>> 0;
  const rand = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}
