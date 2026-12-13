import type { IconName } from "../Icon";

export const NAV: { href: string; label: string; icon: IconName }[] = [
  { href: "/accueil", label: "Accueil", icon: "home" },
  { href: "/explorer", label: "Explorer", icon: "compass" },
  { href: "/tendances", label: "Tendances", icon: "flame" },
  { href: "/bibliotheque", label: "Bibliothèque", icon: "library" },
];

export function isActive(pathname: string, href: string) {
  return pathname === href || pathname.startsWith(`${href}/`);
}
