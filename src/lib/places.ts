/** Listes de choix des formulaires : villes d'un pays et types de pièce d'identité (servies par l'API). */

export interface CityOption {
  id: string;
  name: string;
}
export interface IdTypeOption {
  code: string;
  label: string;
}

/** Valeur interne de l'option « Autre ville… » (jamais envoyée). */
export const OTHER_CITY = "__other__";

/** Codes connus de l'API, utilisés si la liste n'a pas pu être chargée. */
export const ID_TYPE_FALLBACK = ["CNI", "PASSPORT", "DRIVING_LICENSE", "CONSULAR_CARD", "ID_ATTESTATION"] as const;

export function cityNames(list: CityOption[] | null | undefined): string[] {
  return Array.isArray(list) ? list.map((c) => c.name).filter(Boolean) : [];
}

/**
 * Options du type de pièce : la liste de l'API (ou le repli), plus la valeur déjà enregistrée si ce
 * n'est pas un code connu (ancien texte libre), affichée telle quelle.
 */
export function idTypeOptions(
  list: IdTypeOption[] | null | undefined,
  current: string,
  labelOf: (code: string) => string,
  fallback: readonly string[],
): IdTypeOption[] {
  const base = Array.isArray(list) && list.length > 0 ? list : fallback.map((code) => ({ code, label: labelOf(code) }));
  if (current && !base.some((o) => o.code === current)) return [...base, { code: current, label: current }];
  return base;
}
