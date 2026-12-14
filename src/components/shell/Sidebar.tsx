"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { PRO_URL } from "@/lib/config";
import { useApi, useSession } from "@/lib/client/hooks";
import { toggleMenu } from "@/lib/client/sidebar";
import type { Follows } from "@/lib/types";
import { Avatar } from "../Cover";
import { Icon } from "../Icon";
import { LogoImage } from "../Logo";
import { isActive, NAV } from "./nav";
import styles from "./Shell.module.css";

const VISIBLE_SUBS = 7;

/** « Abonnements » : pasteurs (avatars) et églises (logos) suivis, ou invitation à se connecter. */
function Subscriptions() {
  const s = useSession();
  const pathname = usePathname();
  const [all, setAll] = useState(false);
  const { data } = useApi<Follows>(s.status === "authenticated" ? "me/follows" : null);

  if (s.status === "guest") {
    return (
      <div className={styles.sideSignIn}>
        <p>Connectez-vous pour suivre vos pasteurs et retrouver leurs nouveaux messages.</p>
        <Link href={`/connexion?next=${encodeURIComponent(pathname)}`} className={styles.signIn}>
          <Icon name="user" size={20} />
          <span>Se connecter</span>
        </Link>
      </div>
    );
  }
  if (s.status !== "authenticated") return null;

  const subs = [
    ...(data?.preachers ?? []).map((p) => ({ key: `p-${p.id}`, href: `/p/${p.id}`, name: p.name, img: p.avatarUrl })),
    ...(data?.organizations ?? []).map((o) => ({ key: `o-${o.id}`, href: `/e/${o.slug}`, name: o.name, img: o.logoUrl })),
  ];
  const shown = all ? subs : subs.slice(0, VISIBLE_SUBS);
  return (
    <section aria-labelledby="abonnements">
      <h2 id="abonnements" className={styles.sideHeading}>
        Abonnements
      </h2>
      {data && subs.length === 0 ? (
        <p className={styles.sideNote}>
          Suivez une église ou un pasteur depuis <Link href="/explorer">Explorer</Link> : ils apparaîtront ici.
        </p>
      ) : null}
      <ul className={styles.sideNav}>
        {shown.map((x) => (
          <li key={x.key}>
            <Link href={x.href} className={styles.sideLink} aria-current={pathname === x.href ? "page" : undefined}>
              <Avatar src={x.img} name={x.name} size={24} />
              <span className={styles.sideLabel}>{x.name}</span>
            </Link>
          </li>
        ))}
        {subs.length > VISIBLE_SUBS ? (
          <li>
            <button type="button" className={styles.sideLink} onClick={() => setAll((v) => !v)} aria-expanded={all}>
              <Icon name={all ? "chevronUp" : "chevronDown"} size={22} />
              <span className={styles.sideLabel}>{all ? "Afficher moins" : `Afficher ${subs.length - VISIBLE_SUBS} de plus`}</span>
            </button>
          </li>
        ) : null}
      </ul>
    </section>
  );
}

/**
 * Barre latérale façon YouTube. Une seule structure, trois présentations (CSS) :
 * déployée (icônes + libellés), rail (icônes seules), tiroir en surimpression.
 */
export function Sidebar() {
  const pathname = usePathname();
  const watch = pathname.startsWith("/t/");
  return (
    <aside id="barre-laterale" className={styles.sidebar} aria-label="Navigation principale">
      <div className={styles.drawerHead}>
        <button type="button" className="icon-btn icon-btn-sm" onClick={() => toggleMenu(watch)} aria-label="Fermer le menu">
          <Icon name="menu" size={22} />
        </button>
        <Link href="/accueil" aria-label="Eclesify, accueil" className={styles.topLogo}>
          <LogoImage height={22} />
        </Link>
      </div>
      <nav aria-label="Rubriques">
        <ul className={styles.sideNav}>
          {NAV.map((n) => {
            const active = isActive(pathname, n.href);
            return (
              <li key={n.href}>
                <Link href={n.href} className={`${styles.sideLink} ${styles.navLink}`} aria-current={active ? "page" : undefined} title={n.label}>
                  <Icon name={n.icon} filled={active && n.icon !== "compass"} />
                  <span className={styles.sideLabel}>{n.label}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
      <div className={styles.sideMore}>
        <hr className={styles.sideSep} />
        <Subscriptions />
        <hr className={styles.sideSep} />
        <div className={styles.sideCard}>
          <p className={styles.sideCardTitle}>Vous êtes une église ?</p>
          <p className={styles.sideCardText}>Publiez vos prédications et recevez les semences de vos fidèles.</p>
          <a href={PRO_URL} className="btn btn-primary btn-sm">
            Inscrire mon église
          </a>
        </div>
        <nav className={styles.sideLegal} aria-label="Informations">
          <Link href="/">À propos</Link>
          <Link href="/cgu">Conditions</Link>
          <Link href="/confidentialite">Confidentialité</Link>
          <span>© {new Date().getFullYear()} Eclesify</span>
        </nav>
      </div>
    </aside>
  );
}
