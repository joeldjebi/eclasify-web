/**
 * Règles de mise en page de l'accueil façon YouTube (pures, testées) : colonnes de la grille,
 * barre latérale (déployée / rail / tiroir) et position des rangées spéciales.
 * Les valeurs doivent rester alignées sur les media queries de Feed.module.css et Shell.module.css.
 */

/**
 * Cartes par page du fil d'accueil. Ici (module partagé) et non dans HomeFeed : une constante
 * importée d'un module « use client » par une page serveur n'est qu'une référence client, pas un nombre.
 */
export const FEED_PAGE_SIZE = 24;

/** Colonnes de la grille selon la largeur de la fenêtre (du plus large au plus étroit). */
export const GRID_BREAKPOINTS: readonly { minWidth: number; columns: number }[] = [
  { minWidth: 1680, columns: 5 },
  { minWidth: 1280, columns: 4 },
  { minWidth: 1024, columns: 3 },
  { minWidth: 640, columns: 2 },
  { minWidth: 0, columns: 1 },
];

export function gridColumns(width: number): number {
  const w = Number.isFinite(width) ? width : 0;
  return GRID_BREAKPOINTS.find((b) => w >= b.minWidth)?.columns ?? 1;
}

/** Sous cette largeur, la barre latérale devient un tiroir en surimpression. */
export const DRAWER_BELOW = 1024;

export type SidebarMode = "expanded" | "mini";
export const SIDEBAR_STORAGE_KEY = "ecl.sidebar";

/** Lecture tolérante de la préférence enregistrée (déployée par défaut). */
export function parseSidebarMode(raw: string | null | undefined): SidebarMode {
  if (!raw) return "expanded";
  let v: unknown = raw;
  try {
    v = JSON.parse(raw);
  } catch {
    // valeur brute
  }
  return v === "mini" ? "mini" : "expanded";
}

export interface SidebarState {
  /** Préférence persistée sur grand écran */
  mode: SidebarMode;
  /** Tiroir ouvert (petit écran ou page de lecture) */
  drawerOpen: boolean;
}

/** La barre latérale est-elle un tiroir ? (petit écran, ou page de lecture comme sur YouTube) */
export function usesDrawer(width: number, watchPage = false): boolean {
  return watchPage || width < DRAWER_BELOW;
}

/** Effet du bouton « menu » (hamburger). */
export function toggleSidebar(state: SidebarState, width: number, watchPage = false): SidebarState {
  if (usesDrawer(width, watchPage)) return { ...state, drawerOpen: !state.drawerOpen };
  return { mode: state.mode === "expanded" ? "mini" : "expanded", drawerOpen: false };
}

/** Forme visible de la barre latérale. */
export function sidebarPresentation(state: SidebarState, width: number, watchPage = false): "expanded" | "mini" | "drawer" | "hidden" {
  if (usesDrawer(width, watchPage)) return state.drawerOpen ? "drawer" : "hidden";
  return state.mode;
}

/** Bloc du fil d'accueil : une tranche de cartes, ou une rangée spéciale pleine largeur. */
export type FeedBlock<T, S> = { kind: "cards"; items: T[] } | { kind: "special"; special: S };

/**
 * Intercale les rangées spéciales dans la grille : la première après `firstAfterRows` rangées
 * complètes, les suivantes toutes les `everyRows` rangées. Une rangée spéciale n'est placée que
 * si au moins une rangée complète la précède (jamais à la fin d'une liste trop courte).
 */
export function interleaveRows<T, S>(items: T[], columns: number, specials: S[], firstAfterRows = 2, everyRows = 3): FeedBlock<T, S>[] {
  const cols = Math.max(1, Math.floor(columns));
  const blocks: FeedBlock<T, S>[] = [];
  let start = 0;
  let next = firstAfterRows * cols;
  let si = 0;
  while (si < specials.length && next <= items.length) {
    if (next > start) blocks.push({ kind: "cards", items: items.slice(start, next) });
    blocks.push({ kind: "special", special: specials[si++] });
    start = next;
    next += everyRows * cols;
  }
  if (start < items.length) blocks.push({ kind: "cards", items: items.slice(start) });
  return blocks;
}
