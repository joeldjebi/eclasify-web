"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { PRO_URL } from "@/lib/config";
import { Icon } from "../Icon";
import { Logo } from "../Logo";
import { isActive, NAV } from "./nav";
import styles from "./Shell.module.css";

export function Sidebar() {
  const pathname = usePathname();
  return (
    <aside className={styles.sidebar} aria-label="Navigation principale">
      <div className={styles.sideLogo}>
        <Logo href="/accueil" />
      </div>
      <nav>
        <ul className={styles.sideNav}>
          {NAV.map((n) => {
            const active = isActive(pathname, n.href);
            return (
              <li key={n.href}>
                <Link href={n.href} className={styles.sideLink} aria-current={active ? "page" : undefined}>
                  <Icon name={n.icon} filled={active && n.icon !== "compass"} />
                  <span>{n.label}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
      <div className={styles.sideFoot}>
        <div className={styles.sideCard}>
          <p className={styles.sideCardTitle}>Vous êtes une église ?</p>
          <p className={styles.sideCardText}>Publiez vos prédications et recevez les semences de vos fidèles.</p>
          <a href={PRO_URL} className="btn btn-gold btn-sm">
            Inscrire mon église
          </a>
        </div>
        <nav className={styles.sideLegal} aria-label="Informations">
          <Link href="/">À propos</Link>
          <Link href="/cgu">CGU</Link>
          <Link href="/confidentialite">Confidentialité</Link>
        </nav>
      </div>
    </aside>
  );
}
