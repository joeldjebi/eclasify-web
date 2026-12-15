"use client";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { PRO_URL } from "@/lib/config";
import { useApi, useSession } from "@/lib/client/hooks";
import { closeDrawer } from "@/lib/client/sidebar";
import type { Follows } from "@/lib/types";
import { Avatar } from "../Cover";
import { Icon } from "../Icon";
import { LogoImage } from "../Logo";
import { isActive, LIBRARY, NAV, scrollToTopIfCurrent } from "./nav";
import { SearchBox, SearchBoxFallback } from "./SearchBox";
import styles from "./Shell.module.css";

const VISIBLE_SUBS = 6;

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
        <Link href={`/connexion?next=${encodeURIComponent(pathname)}`} className="btn btn-soft btn-sm">
          <Icon name="user" size={18} />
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
    <section aria-labelledby="abonnements" className={styles.sideGroup}>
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
              <Icon name={all ? "chevronUp" : "chevronDown"} size={20} className={styles.sideIcon} />
              <span className={styles.sideLabel}>{all ? "Afficher moins" : `Afficher ${subs.length - VISIBLE_SUBS} de plus`}</span>
            </button>
          </li>
        ) : null}
      </ul>
    </section>
  );
}

/** Rubriques de la Bibliothèque (Récents, Favoris…) ; l'onglet actif est lu dans l'URL. */
function LibraryLinks({ withParams = true }: { withParams?: boolean }) {
  const pathname = usePathname();
  return withParams ? <LibraryLinksWithParams pathname={pathname} /> : <LibraryList pathname={pathname} tab={null} />;
}
function LibraryLinksWithParams({ pathname }: { pathname: string }) {
  const params = useSearchParams();
  return <LibraryList pathname={pathname} tab={params.get("onglet") ?? "recents"} />;
}
function LibraryList({ pathname, tab }: { pathname: string; tab: string | null }) {
  return (
    <ul className={styles.sideNav}>
      {LIBRARY.map((n) => {
        const active = pathname === "/bibliotheque" && tab === n.tab;
        return (
          <li key={n.tab}>
            <Link href={n.href} className={`${styles.sideLink} ${styles.navLink}`} aria-current={active ? "page" : undefined} title={n.label}>
              <Icon name={n.icon} size={20} className={styles.sideIcon} filled={active && n.icon === "heart"} />
              <span className={styles.sideLabel}>{n.label}</span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

/**
 * Barre latérale façon Apple Musique : translucide, logo et recherche en haut, rubriques à icône
 * bleue (pastille grise pour la page active), section « Bibliothèque », abonnements.
 * Une seule structure, trois présentations (CSS) : déployée, rail (icônes seules), tiroir.
 */
export function Sidebar() {
  const pathname = usePathname();
  return (
    <aside id="barre-laterale" className={styles.sidebar} aria-label="Navigation principale">
      <div className={styles.sideTop}>
        <Link href="/accueil" aria-label="Eclesify, accueil" className={styles.sideLogo}>
          <LogoImage height={24} />
        </Link>
        <button type="button" className={`icon-btn icon-btn-sm ${styles.drawerClose}`} onClick={closeDrawer} aria-label="Fermer le menu">
          <Icon name="close" size={20} />
        </button>
      </div>
      <div className={styles.sideSearch}>
        <Suspense fallback={<SearchBoxFallback />}>
          <SearchBox id="recherche-laterale" />
        </Suspense>
      </div>
      <Link href="/recherche" className={`${styles.sideLink} ${styles.navLink} ${styles.railSearch}`} title="Rechercher" aria-current={pathname === "/recherche" ? "page" : undefined}>
        <Icon name="search" size={20} className={styles.sideIcon} />
        <span className={styles.sideLabel}>Rechercher</span>
      </Link>
      <nav aria-label="Rubriques">
        <ul className={styles.sideNav}>
          {NAV.filter((n) => n.href !== "/bibliotheque").map((n) => {
            const active = isActive(pathname, n.href);
            return (
              <li key={n.href}>
                <Link
                  href={n.href}
                  className={`${styles.sideLink} ${styles.navLink}`}
                  aria-current={active ? "page" : undefined}
                  title={n.label}
                  // Déjà sur cette page (« Accueil » sur l'accueil) : retour en haut, en douceur
                  onClick={(e) => scrollToTopIfCurrent(e, pathname, n.href)}
                >
                  <Icon name={n.icon} size={20} className={styles.sideIcon} filled={active && n.icon !== "compass"} />
                  <span className={styles.sideLabel}>{n.label}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
      <nav aria-labelledby="bibliotheque-t" className={styles.sideGroup}>
        <h2 id="bibliotheque-t" className={styles.sideHeading}>
          Bibliothèque
        </h2>
        <Suspense fallback={<LibraryLinks withParams={false} />}>
          <LibraryLinks />
        </Suspense>
      </nav>
      <div className={styles.sideMore}>
        <Subscriptions />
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
