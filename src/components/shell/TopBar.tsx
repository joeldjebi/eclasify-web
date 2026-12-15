"use client";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { usePathname } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { fullName } from "@/lib/format";
import { useSession } from "@/lib/client/hooks";
import { toggleMenu, useSidebar } from "@/lib/client/sidebar";
import { Avatar } from "../Cover";
import { Icon } from "../Icon";
import { LogoImage } from "../Logo";
import { ThemeToggle } from "../ThemeToggle";
import { SearchBox, SearchBoxFallback } from "./SearchBox";
import styles from "./Shell.module.css";

/**
 * Titre compact de l'en-tête : le grand titre (h1) de la page reparaît en petit, au centre de
 * l'en-tête, dès qu'il a défilé sous la barre (comme les grands titres d'iOS / des apps Apple).
 */
function useCompactTitle(pathname: string) {
  const [state, setState] = useState<{ title: string; shown: boolean; scrolled: boolean }>({ title: "", shown: false, scrolled: false });
  useEffect(() => {
    let io: IntersectionObserver | null = null;
    let timer = 0;
    const onScroll = () => setState((s) => (s.scrolled === window.scrollY > 4 ? s : { ...s, scrolled: window.scrollY > 4 }));
    const attach = (attempt: number) => {
      const h1 = document.querySelector<HTMLElement>("#contenu h1:not(.sr-only)");
      if (!h1) {
        setState((s) => ({ ...s, title: "", shown: false }));
        // Pages rendues côté client (Bibliothèque, Profil) : le titre arrive un peu plus tard
        if (attempt < 6) timer = window.setTimeout(() => attach(attempt + 1), 250);
        return;
      }
      const title = (h1.textContent ?? "").trim();
      setState((s) => ({ ...s, title, shown: false }));
      if (typeof IntersectionObserver === "undefined") return;
      const bar = Number.parseInt(getComputedStyle(document.documentElement).getPropertyValue("--topbar-h"), 10) || 52;
      io = new IntersectionObserver(
        ([e]) => setState((s) => ({ ...s, shown: !e.isIntersecting && e.boundingClientRect.top < bar })),
        { rootMargin: `-${bar}px 0px 0px 0px` },
      );
      io.observe(h1);
    };
    attach(0);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      io?.disconnect();
      window.clearTimeout(timer);
      window.removeEventListener("scroll", onScroll);
    };
  }, [pathname]);
  return state;
}

/**
 * En-tête du contenu, collant et translucide (flou + saturation) : bouton de menu, logo quand la
 * barre latérale est masquée, titre compact au défilement, recherche (mobile), apparence, compte.
 */
export function TopBar() {
  const s = useSession();
  const t = useTranslations("TopBar");
  const sb = useSidebar();
  const pathname = usePathname();
  const [mobileSearch, setMobileSearch] = useState(false);
  const name = fullName(s.me);
  const compact = useCompactTitle(pathname);

  return (
    <header className={styles.topbar} data-search={mobileSearch ? "open" : "closed"} data-scrolled={compact.scrolled || undefined}>
      <div className={styles.topLeft}>
        <button
          type="button"
          className="icon-btn icon-btn-sm"
          onClick={() => toggleMenu(false)}
          aria-label={sb.drawerOpen ? t("closeMenu") : t("menu")}
          aria-controls="barre-laterale"
          aria-expanded={sb.drawerOpen || undefined}
        >
          <Icon name="menu" size={20} />
        </button>
        <Link href="/accueil" className={styles.topLogo} aria-label={t("homeLink")}>
          <LogoImage height={22} />
        </Link>
      </div>

      <p className={styles.compactTitle} data-shown={compact.shown || undefined} aria-hidden="true">
        {compact.title}
      </p>

      <div className={styles.topSearch}>
        {mobileSearch ? (
          <>
            <Suspense fallback={<SearchBoxFallback />}>
              <SearchBox autoFocus id="recherche-entete" onDone={() => setMobileSearch(false)} />
            </Suspense>
            <button type="button" className={styles.cancel} onClick={() => setMobileSearch(false)}>
              {t("cancel")}
            </button>
          </>
        ) : null}
      </div>

      <div className={styles.topRight}>
        <button type="button" className={`icon-btn icon-btn-sm ${styles.searchToggle}`} onClick={() => setMobileSearch(true)} aria-label={t("search")}>
          <Icon name="search" size={20} />
        </button>
        <ThemeToggle />
        {s.status === "authenticated" ? (
          <Link href="/profil" className={styles.avatarLink} aria-label={name ? t("profileOf", { name }) : t("myProfile")}>
            <Avatar src={s.me?.avatarUrl} name={name ?? t("member")} size={30} />
          </Link>
        ) : s.status === "guest" ? (
          <Link href={`/connexion?next=${encodeURIComponent(pathname)}`} className={styles.signIn}>
            <Icon name="user" size={18} />
            <span>{t("signIn")}</span>
          </Link>
        ) : (
          <span className={styles.avatarSkeleton} aria-hidden="true" />
        )}
      </div>
    </header>
  );
}
