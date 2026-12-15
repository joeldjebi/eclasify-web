import type { IconName } from "../Icon";

export const NAV: { href: string; label: string; icon: IconName }[] = [
  { href: "/accueil", label: "Accueil", icon: "home" },
  { href: "/explorer", label: "Explorer", icon: "compass" },
  { href: "/tendances", label: "Tendances", icon: "flame" },
  { href: "/bibliotheque", label: "Bibliothèque", icon: "library" },
];

/** Section « Bibliothèque » de la barre latérale (onglets de /bibliotheque). */
export const LIBRARY: { tab: string; href: string; label: string; icon: IconName }[] = [
  { tab: "recents", href: "/bibliotheque", label: "Récents", icon: "clock" },
  { tab: "favoris", href: "/bibliotheque?onglet=favoris", label: "Favoris", icon: "heart" },
  { tab: "abonnements", href: "/bibliotheque?onglet=abonnements", label: "Abonnements", icon: "user" },
  { tab: "semences", href: "/bibliotheque?onglet=semences", label: "Semences", icon: "seed" },
];

/** Onglets du bas (mobile) : les rubriques, puis la recherche (comme les apps Apple). */
export const TABS: { href: string; label: string; icon: IconName }[] = [...NAV, { href: "/recherche", label: "Rechercher", icon: "search" }];

export function isActive(pathname: string, href: string) {
  return pathname === href || pathname.startsWith(`${href}/`);
}
