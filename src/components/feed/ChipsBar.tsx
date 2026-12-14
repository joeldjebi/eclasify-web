"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { Icon } from "../Icon";
import styles from "./Feed.module.css";

export interface Chip {
  key: string;
  label: string;
}

/** Barre de filtres collante, défilement horizontal avec flèches sur ordinateur (comme YouTube). */
export function ChipsBar({ chips, active, onChange }: { chips: Chip[]; active: string; onChange: (key: string) => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const [edges, setEdges] = useState({ left: false, right: false });

  const measure = useCallback(() => {
    const el = ref.current;
    if (!el) return;
    setEdges({ left: el.scrollLeft > 4, right: el.scrollLeft + el.clientWidth < el.scrollWidth - 4 });
  }, []);

  useEffect(() => {
    measure();
    const el = ref.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [measure, chips.length]);

  const scrollBy = (dir: 1 | -1) => ref.current?.scrollBy({ left: dir * ref.current.clientWidth * 0.7, behavior: "smooth" });

  return (
    <div className={styles.chipsBar}>
      {edges.left ? (
        <div className={`${styles.chipArrow} ${styles.chipArrowLeft}`}>
          <button type="button" className="icon-btn icon-btn-sm" onClick={() => scrollBy(-1)} aria-label="Filtres précédents">
            <Icon name="chevronLeft" size={20} />
          </button>
        </div>
      ) : null}
      <div className={styles.chips} ref={ref} onScroll={measure} role="toolbar" aria-label="Filtres">
        {chips.map((c) => (
          <button key={c.key} type="button" className="chip" aria-pressed={c.key === active} onClick={() => onChange(c.key)}>
            {c.label}
          </button>
        ))}
      </div>
      {edges.right ? (
        <div className={`${styles.chipArrow} ${styles.chipArrowRight}`}>
          <button type="button" className="icon-btn icon-btn-sm" onClick={() => scrollBy(1)} aria-label="Filtres suivants">
            <Icon name="chevronRight" size={20} />
          </button>
        </div>
      ) : null}
    </div>
  );
}
