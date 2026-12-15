"use client";
import { useTranslations } from "next-intl";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Icon } from "../Icon";
import styles from "./Shell.module.css";

/**
 * Champ de recherche arrondi (loupe à gauche, fond gris), façon Apple : en haut de la barre latérale
 * sur ordinateur, dans l'en-tête sur mobile et tablette. Reprend la requête de /recherche.
 */
export function SearchBox({ onDone, autoFocus = false, id = "recherche" }: { onDone?: () => void; autoFocus?: boolean; id?: string }) {
  const router = useRouter();
  const t = useTranslations("SearchBox");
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
      <Icon name="search" size={16} strokeWidth={2.4} className={styles.searchIcon} />
      <input
        ref={ref}
        id={id}
        type="search"
        name="q"
        value={q}
        onChange={(e) => setQ(e.target.value)}
        placeholder={t("placeholder")}
        aria-label={t("label")}
        enterKeyHint="search"
        autoComplete="off"
      />
      <button type="submit" className="sr-only">
        {t("submit")}
      </button>
    </form>
  );
}

/** Emplacement réservé pendant le chargement (même hauteur que le champ). */
export function SearchBoxFallback() {
  return <div className={styles.search} aria-hidden="true" />;
}
