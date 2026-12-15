"use client";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { usePathname } from "next/navigation";
import { Icon } from "../Icon";
import { isActive, scrollToTopIfCurrent, TABS } from "./nav";
import styles from "./Shell.module.css";

/** Barre d'onglets du bas (mobile), translucide et floutée comme dans l'app ; onglet actif en bleu. */
export function TabBar() {
  const pathname = usePathname();
  const t = useTranslations("Nav");
  return (
    <nav className={styles.tabbar} aria-label={t("main")}>
      {TABS.map((n) => {
        const active = isActive(pathname, n.href);
        return (
          <Link key={n.href} href={n.href} className={styles.tab} aria-current={active ? "page" : undefined} onClick={(e) => scrollToTopIfCurrent(e, pathname, n.href)}>
            <Icon name={n.icon} size={24} filled={active && n.icon !== "compass" && n.icon !== "search"} />
            <span>{t(n.key)}</span>
          </Link>
        );
      })}
    </nav>
  );
}
