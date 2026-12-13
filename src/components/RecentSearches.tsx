"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { addRecentSearch, clearRecentSearches, getRecentSearches } from "@/lib/client/storage";
import { Icon } from "./Icon";

/** Mémorise la recherche courante et affiche les 8 dernières (sur cet appareil). */
export function RecentSearches({ current }: { current?: string }) {
  const [list, setList] = useState<string[]>([]);
  useEffect(() => {
    if (current) addRecentSearch(current);
    // eslint-disable-next-line react-hooks/set-state-in-effect -- lecture de localStorage après montage
    setList(getRecentSearches());
  }, [current]);
  if (current || list.length === 0) return null;
  return (
    <section className="section" aria-labelledby="recentes">
      <div className="section-head">
        <h2 id="recentes" className="section-title">
          Recherches récentes
        </h2>
        <button
          type="button"
          className="section-link"
          onClick={() => {
            clearRecentSearches();
            setList([]);
          }}
        >
          Effacer
        </button>
      </div>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
        {list.map((q) => (
          <Link key={q} href={`/recherche?q=${encodeURIComponent(q)}`} className="chip">
            <Icon name="clock" size={14} /> {q}
          </Link>
        ))}
      </div>
    </section>
  );
}
