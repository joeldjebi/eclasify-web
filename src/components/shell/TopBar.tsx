"use client";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useRef, useState } from "react";
import { fullName } from "@/lib/format";
import { useSession } from "@/lib/client/hooks";
import { toggleMenu, useSidebar } from "@/lib/client/sidebar";
import { Avatar } from "../Cover";
import { Icon } from "../Icon";
import { LogoImage } from "../Logo";
import { ThemeToggle } from "../ThemeToggle";
import styles from "./Shell.module.css";

function SearchBox({ onDone, autoFocus = false }: { onDone?: () => void; autoFocus?: boolean }) {
  const router = useRouter();
  const params = useSearchParams();
  const pathname = usePathname();
  const initial = pathname === "/recherche" ? params.get("q") ?? "" : "";
  const [q, setQ] = useState(initial);
  const [seen, setSeen] = useState(initial);
  const ref = useRef<HTMLInputElement>(null);
  if (initial !== seen) {
    setSeen(initial);
    setQ(initial);
  }
  useEffect(() => {
    if (autoFocus) ref.current?.focus();
  }, [autoFocus]);
  return (
    <form
      role="search"
      className={styles.search}
      onSubmit={(e) => {
        e.preventDefault();
        const v = q.trim();
        router.push(v ? `/recherche?q=${encodeURIComponent(v)}` : "/recherche");
        onDone?.();
      }}
    >
      <input
        ref={ref}
        type="search"
        name="q"
        value={q}
        onChange={(e) => setQ(e.target.value)}
        placeholder="Rechercher une prédication, un pasteur, une église"
        aria-label="Rechercher"
        enterKeyHint="search"
        autoComplete="off"
      />
      <button type="submit" className={styles.searchBtn} aria-label="Lancer la recherche">
        <Icon name="search" size={20} />
      </button>
    </form>
  );
}

export function TopBar({ watch = false }: { watch?: boolean }) {
  const s = useSession();
  const sb = useSidebar();
  const pathname = usePathname();
  const [mobileSearch, setMobileSearch] = useState(false);
  const name = fullName(s.me) ?? "Mon profil";

  return (
    <header className={styles.topbar} data-search={mobileSearch ? "open" : "closed"}>
      <div className={styles.topLeft}>
        <button
          type="button"
          className="icon-btn icon-btn-sm"
          onClick={() => toggleMenu(watch)}
          aria-label={sb.drawerOpen ? "Fermer le menu" : "Menu"}
          aria-controls="barre-laterale"
          aria-expanded={sb.drawerOpen || undefined}
        >
          <Icon name="menu" size={22} />
        </button>
        <Link href="/accueil" className={styles.topLogo} aria-label="Eclesify, accueil">
          <LogoImage height={22} />
        </Link>
      </div>

      <div className={styles.topCenter}>
        {mobileSearch ? (
          <button type="button" className="icon-btn icon-btn-sm" onClick={() => setMobileSearch(false)} aria-label="Fermer la recherche">
            <Icon name="arrowLeft" size={22} />
          </button>
        ) : null}
        <Suspense fallback={<div className={styles.search} />}>
          <SearchBox autoFocus={mobileSearch} onDone={() => setMobileSearch(false)} />
        </Suspense>
      </div>

      <div className={styles.topRight}>
        <button type="button" className={`icon-btn icon-btn-sm ${styles.searchToggle}`} onClick={() => setMobileSearch(true)} aria-label="Rechercher">
          <Icon name="search" size={22} />
        </button>
        <ThemeToggle />
        {s.status === "authenticated" ? (
          <Link href="/profil" className={styles.avatarLink} aria-label={`${name} : mon profil`}>
            <Avatar src={s.me?.avatarUrl} name={fullName(s.me) ?? "Fidèle"} size={32} />
          </Link>
        ) : s.status === "guest" ? (
          <Link href={`/connexion?next=${encodeURIComponent(pathname)}`} className={styles.signIn}>
            <Icon name="user" size={20} />
            <span>Se connecter</span>
          </Link>
        ) : (
          <span className={styles.avatarSkeleton} aria-hidden="true" />
        )}
      </div>
    </header>
  );
}
