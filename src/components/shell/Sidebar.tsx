"use client";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { usePathname, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { PRO_URL } from "@/lib/config";
import { useApi, useSession } from "@/lib/client/hooks";
import { closeDrawer } from "@/lib/client/sidebar";
import type { Follows } from "@/lib/types";
import { Avatar } from "../Cover";
import { Icon } from "../Icon";
import { LanguageSwitcher } from "../LanguageSwitcher";
import { LogoImage } from "../Logo";
import { isActive, LIBRARY, NAV, scrollToTopIfCurrent } from "./nav";
import { SearchBox, SearchBoxFallback } from "./SearchBox";
import styles from "./Shell.module.css";

const VISIBLE_SUBS = 6;

/** « Abonnements » : pasteurs (avatars) et églises (logos) suivis, ou invitation à se connecter. */
function Subscriptions() {
  const s = useSession();
  const t = useTranslations("Sidebar");
  const pathname = usePathname();
  const [all, setAll] = useState(false);
  const { data } = useApi<Follows>(s.status === "authenticated" ? "me/follows" : null);

  if (s.status === "guest") {
    return (
      <div className={styles.sideSignIn}>
        <p>{t("signInPrompt")}</p>
        <Link href={`/connexion?next=${encodeURIComponent(pathname)}`} className="btn btn-soft btn-sm">
          <Icon name="user" size={18} />
          <span>{t("signIn")}</span>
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
        {t("following")}
      </h2>
      {data && subs.length === 0 ? (
        <p className={styles.sideNote}>
          {t.rich("followingEmpty", { link: (chunks) => <Link href="/explorer">{chunks}</Link> })}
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
              <span className={styles.sideLabel}>{all ? t("showLess") : t("showMore", { count: subs.length - VISIBLE_SUBS })}</span>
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
  const t = useTranslations("Nav");
  return (
    <ul className={styles.sideNav}>
      {LIBRARY.map((n) => {
        const active = pathname === "/bibliotheque" && tab === n.tab;
        return (
          <li key={n.tab}>
            <Link href={n.href} className={`${styles.sideLink} ${styles.navLink}`} aria-current={active ? "page" : undefined} title={t(n.key)}>
              <Icon name={n.icon} size={20} className={styles.sideIcon} filled={active && n.icon === "heart"} />
              <span className={styles.sideLabel}>{t(n.key)}</span>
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
  const t = useTranslations("Sidebar");
  const tn = useTranslations("Nav");
  const tp = useTranslations("Prayer.nav");
  return (
    <aside id="barre-laterale" className={styles.sidebar} aria-label={tn("main")}>
      <div className={styles.sideTop}>
        <Link href="/accueil" aria-label={t("homeLink")} className={styles.sideLogo}>
          <LogoImage height={24} />
        </Link>
        <button type="button" className={`icon-btn icon-btn-sm ${styles.drawerClose}`} onClick={closeDrawer} aria-label={t("closeMenu")}>
          <Icon name="close" size={20} />
        </button>
      </div>
      <div className={styles.sideSearch}>
        <Suspense fallback={<SearchBoxFallback />}>
          <SearchBox id="recherche-laterale" />
        </Suspense>
      </div>
      <Link href="/recherche" className={`${styles.sideLink} ${styles.navLink} ${styles.railSearch}`} title={tn("search")} aria-current={pathname === "/recherche" ? "page" : undefined}>
        <Icon name="search" size={20} className={styles.sideIcon} />
        <span className={styles.sideLabel}>{tn("search")}</span>
      </Link>
      <nav aria-label={tn("sections")}>
        <ul className={styles.sideNav}>
          {NAV.filter((n) => n.href !== "/bibliotheque").map((n) => {
            const active = isActive(pathname, n.href);
            return (
              <li key={n.href}>
                <Link
                  href={n.href}
                  className={`${styles.sideLink} ${styles.navLink}`}
                  aria-current={active ? "page" : undefined}
                  title={tn(n.key)}
                  // Déjà sur cette page (« Accueil » sur l'accueil) : retour en haut, en douceur
                  onClick={(e) => scrollToTopIfCurrent(e, pathname, n.href)}
                >
                  <Icon name={n.icon} size={20} className={styles.sideIcon} filled={active && n.icon !== "compass"} />
                  <span className={styles.sideLabel}>{tn(n.key)}</span>
                </Link>
              </li>
            );
          })}
                  <li>
            <Link
              href="/serviteurs"
              className={`${styles.sideLink} ${styles.navLink}`}
              aria-current={isActive(pathname, "/serviteurs") ? "page" : undefined}
              title={tn("servants")}
            >
              <Icon name="user" size={20} className={styles.sideIcon} />
              <span className={styles.sideLabel}>{tn("servants")}</span>
            </Link>
          </li>
        </ul>
      </nav>
      <nav aria-labelledby="priere-t" className={styles.sideGroup}>
        <h2 id="priere-t" className={styles.sideHeading}>
          {tp("heading")}
        </h2>
        <ul className={styles.sideNav}>
          {(
            [
              { href: "/priere", key: "ask", icon: "handHeart" },
              { href: "/mur-de-priere", key: "wall", icon: "users" },
              { href: "/intercesseurs", key: "intercessors", icon: "user" },
            ] as const
          ).map((n) => (
            <li key={n.href}>
              <Link href={n.href} className={`${styles.sideLink} ${styles.navLink}`} aria-current={pathname === n.href ? "page" : undefined} title={tp(n.key)}>
                <Icon name={n.icon} size={20} className={styles.sideIcon} filled={pathname === n.href && n.icon === "handHeart"} />
                <span className={styles.sideLabel}>{tp(n.key)}</span>
              </Link>
            </li>
          ))}
        </ul>
      </nav>
      <nav aria-labelledby="bibliotheque-t" className={styles.sideGroup}>
        <h2 id="bibliotheque-t" className={styles.sideHeading}>
          {tn("library")}
        </h2>
        <Suspense fallback={<LibraryLinks withParams={false} />}>
          <LibraryLinks />
        </Suspense>
      </nav>
      {/* Rail (icônes seules) : sélecteur compact empilé, en bas */}
      <div className={styles.railLang}>
        <LanguageSwitcher compact />
      </div>
      <div className={styles.sideMore}>
        <Subscriptions />
        <div className={styles.sideCard}>
          <p className={styles.sideCardTitle}>{t("churchTitle")}</p>
          <p className={styles.sideCardText}>{t("churchText")}</p>
          <a href={PRO_URL} className="btn btn-primary btn-sm">
            {t("churchCta")}
          </a>
        </div>
        <div className={styles.sideLang}>
          <span className={styles.sideLangLabel}>{t("language")}</span>
          <LanguageSwitcher compact />
        </div>
        <nav className={styles.sideLegal} aria-label={t("legal")}>
          <Link href="/">{t("about")}</Link>
          <Link href="/cgu">{t("terms")}</Link>
          <Link href="/confidentialite">{t("privacy")}</Link>
          <Link href="/suppression-compte">{t("deletion")}</Link>
          <span>© {new Date().getFullYear()} Eclesify</span>
        </nav>
      </div>
    </aside>
  );
}
