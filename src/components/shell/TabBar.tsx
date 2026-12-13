"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Icon } from "../Icon";
import { isActive, NAV } from "./nav";
import styles from "./Shell.module.css";

/** Barre d'onglets du bas (mobile), translucide comme dans l'app. */
export function TabBar() {
  const pathname = usePathname();
  return (
    <nav className={styles.tabbar} aria-label="Navigation principale">
      {NAV.map((n) => {
        const active = isActive(pathname, n.href);
        return (
          <Link key={n.href} href={n.href} className={styles.tab} aria-current={active ? "page" : undefined}>
            <Icon name={n.icon} size={24} filled={active && n.icon !== "compass"} />
            <span>{n.label}</span>
          </Link>
        );
      })}
    </nav>
  );
}
