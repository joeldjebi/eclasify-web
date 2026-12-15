import type { IconName } from "../Icon";

/** Clés de libellé : espace de noms « Nav » des messages. */
export type NavKey = "home" | "explore" | "trending" | "library" | "search";
export type LibraryKey = "recent" | "favorites" | "following" | "seeds";

export const NAV: { href: string; key: NavKey; icon: IconName }[] = [
  { href: "/accueil", key: "home", icon: "home" },
  { href: "/explorer", key: "explore", icon: "compass" },
  { href: "/tendances", key: "trending", icon: "flame" },
  { href: "/bibliotheque", key: "library", icon: "library" },
];

/** Section « Bibliothèque » de la barre latérale (onglets de /bibliotheque). */
export const LIBRARY: { tab: string; href: string; key: LibraryKey; icon: IconName }[] = [
  { tab: "recents", href: "/bibliotheque", key: "recent", icon: "clock" },
  { tab: "favoris", href: "/bibliotheque?onglet=favoris", key: "favorites", icon: "heart" },
  { tab: "abonnements", href: "/bibliotheque?onglet=abonnements", key: "following", icon: "user" },
  { tab: "semences", href: "/bibliotheque?onglet=semences", key: "seeds", icon: "seed" },
];

/** Onglets du bas (mobile) : les rubriques, puis la recherche (comme les apps Apple). */
export const TABS: { href: string; key: NavKey; icon: IconName }[] = [...NAV, { href: "/recherche", key: "search", icon: "search" }];

export function isActive(pathname: string, href: string) {
  return pathname === href || pathname.startsWith(`${href}/`);
}

/**
 * Clic sur la rubrique de la page déjà ouverte (« Accueil » sur l'accueil…) : au lieu de recharger,
 * la page remonte en haut en douceur, comme dans les apps iOS. Renvoie true si le clic est absorbé.
 * Clic modifié (nouvel onglet, Cmd/Ctrl…) : comportement normal du lien.
 */
export function scrollToTopIfCurrent(
  e: { preventDefault(): void; button?: number; metaKey?: boolean; ctrlKey?: boolean; shiftKey?: boolean; altKey?: boolean },
  pathname: string,
  href: string,
): boolean {
  if (pathname !== href || (e.button ?? 0) !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return false;
  e.preventDefault();
  if (typeof window === "undefined") return true;
  const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  window.scrollTo({ top: 0, behavior: reduce ? "auto" : "smooth" });
  return true;
}
