"use client";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { fullName } from "@/lib/format";
import { useSession } from "@/lib/client/hooks";
import { Avatar } from "../Cover";
import { Icon } from "../Icon";
import { LogoMark } from "../Logo";
import { ThemeToggle } from "../ThemeToggle";
import styles from "./Shell.module.css";

function SearchBox() {
  const router = useRouter();
  const params = useSearchParams();
  const pathname = usePathname();
  const initial = pathname === "/recherche" ? params.get("q") ?? "" : "";
  const [q, setQ] = useState(initial);
  const [seen, setSeen] = useState(initial);
  if (initial !== seen) {
    setSeen(initial);
    setQ(initial);
  }
  return (
    <form
      role="search"
      className={styles.search}
      onSubmit={(e) => {
        e.preventDefault();
        const v = q.trim();
        router.push(v ? `/recherche?q=${encodeURIComponent(v)}` : "/recherche");
      }}
    >
      <Icon name="search" size={18} className={styles.searchIcon} />
      <input
        type="search"
        name="q"
        value={q}
        onChange={(e) => setQ(e.target.value)}
        placeholder="Rechercher un message, un pasteur, une église"
        aria-label="Rechercher"
        enterKeyHint="search"
        autoComplete="off"
      />
    </form>
  );
}

export function TopBar() {
  const s = useSession();
  const pathname = usePathname();
  const name = fullName(s.me) ?? "Mon profil";
  return (
    <header className={styles.topbar}>
      <Link href="/accueil" className={styles.topLogo} aria-label="Eclesify, accueil">
        <LogoMark size={30} />
      </Link>
      <Suspense fallback={<div className={styles.search} />}>
        <SearchBox />
      </Suspense>
      <div className={styles.topRight}>
        <ThemeToggle />
        {s.status === "authenticated" ? (
          <Link href="/profil" className={styles.avatarLink} aria-label={`${name} : mon profil`}>
            <Avatar src={s.me?.avatarUrl} name={fullName(s.me) ?? "Fidèle"} size={36} />
          </Link>
        ) : s.status === "guest" ? (
          <Link href={`/connexion?next=${encodeURIComponent(pathname)}`} className="btn btn-gold btn-sm">
            Se connecter
          </Link>
        ) : (
          <span className={styles.avatarSkeleton} aria-hidden="true" />
        )}
      </div>
    </header>
  );
}
