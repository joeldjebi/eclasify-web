/**
 * Rangées horizontales (accueil, pages Pasteur / Église…) : 10 éléments au plus,
 * puis une tuile « Voir tout » vers la page dédiée quand il en reste d'autres.
 */

/** Nombre maximal d'éléments affichés dans une rangée horizontale. */
export const ROW_MAX = 10;

export interface CappedRow<T> {
  /** Éléments à afficher (au plus `max`) */
  items: T[];
  /** Tuile « Voir tout » à ajouter après les éléments, avec le total s'il est connu ; null sinon */
  seeAll: { total: number | null } | null;
}

/**
 * Coupe une rangée à `max` éléments. La tuile « Voir tout » n'apparaît que s'il y a plus de `max`
 * éléments (d'après `total` s'il est connu, sinon d'après la liste reçue) ; à `max` ou moins,
 * le titre de la section reste le seul lien vers la page dédiée.
 */
export function capRow<T>(items: readonly T[], total?: number | null, max: number = ROW_MAX): CappedRow<T> {
  const limit = Math.max(0, Math.floor(max));
  const known = typeof total === "number" && Number.isFinite(total) && total >= 0 ? Math.max(Math.floor(total), items.length) : null;
  const count = known ?? items.length;
  return {
    items: items.slice(0, limit),
    seeAll: count > limit ? { total: known } : null,
  };
}

/**
 * Écarte d'une rangée les éléments déjà montrés dans la rangée voisine, pour ne pas répéter le même
 * message deux fois de suite. Si moins de `min` éléments resteraient, la liste est gardée telle quelle.
 */
export function withoutSeen<T extends { id: string }>(items: readonly T[], seenIds: readonly string[], min = 1): T[] {
  const seen = new Set(seenIds);
  const rest = items.filter((x) => !seen.has(x.id));
  return rest.length >= min ? rest : [...items];
}

/** Seuil des « Courts messages » : moins de 10 minutes. */
export const SHORT_MAX_SEC = 600;

/**
 * Court message : média présent et durée connue de moins de 10 min.
 * L'API publique n'a pas de filtre de durée (GET /catalog/teachings) : le tri se fait ici.
 */
export function isShortTeaching(t: { mediaKind: string | null; durationSec: number | null }): boolean {
  const d = t.durationSec ?? 0;
  return !!t.mediaKind && d > 0 && d < SHORT_MAX_SEC;
}

/** Numéro de page lu dans l'URL (`?page=`) : entier ≥ 1, sinon 1. */
export function parsePage(raw: string | string[] | undefined): number {
  const v = Array.isArray(raw) ? raw[0] : raw;
  const n = Number(v);
  return Number.isInteger(n) && n >= 1 && n <= 10_000 ? n : 1;
}

/** Nombre de pages (au moins 1). */
export function pageCount(total: number, limit: number): number {
  return Math.max(1, Math.ceil(Math.max(0, total) / Math.max(1, limit)));
}
