"use client";
import { useTranslations } from "next-intl";
import { useCallback, useEffect, useRef, useState } from "react";
import { Icon } from "./Icon";
import styles from "./Shelf.module.css";

export type CarouselSize = "sm" | "md" | "lg" | "wide" | "feature" | "person" | "tall";

/**
 * Rangée horizontale façon Apple : titre de section (« Titre › »), flèches discrètes à droite
 * (masquées aux extrémités et sur écran tactile), défilement natif avec accrochage (scroll-snap).
 * Les enfants sont des éléments de liste (`ShelfItem`).
 */
export function Carousel({
  id,
  heading,
  sub,
  action,
  size = "md",
  label,
  toolbar,
  resetKey,
  trackId,
  busy,
  children,
}: {
  /** Identifiant du titre (aria-labelledby) */
  id: string;
  /** Contenu du titre h2 (texte, ou lien « Titre › ») */
  heading: React.ReactNode;
  sub?: React.ReactNode;
  action?: React.ReactNode;
  size?: CarouselSize;
  /** Nom de la rangée pour les flèches (« Faire défiler : Tendances ») */
  label: string;
  /** Contenu entre le titre et la rangée (onglets) */
  toolbar?: React.ReactNode;
  /** Quand il change (autre onglet), la rangée revient au début */
  resetKey?: string;
  /** Identifiant de la rangée (aria-controls des onglets) */
  trackId?: string;
  /** Rangée en cours de chargement */
  busy?: boolean;
  children: React.ReactNode;
}) {
  const t = useTranslations("Carousel");
  const ref = useRef<HTMLDivElement>(null);
  const [edges, setEdges] = useState({ left: false, right: false });

  const measure = useCallback(() => {
    const el = ref.current;
    if (!el) return;
    const left = el.scrollLeft > 4;
    const right = el.scrollLeft + el.clientWidth < el.scrollWidth - 4;
    setEdges((e) => (e.left === left && e.right === right ? e : { left, right }));
  }, []);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const raf = requestAnimationFrame(measure);
    if (typeof ResizeObserver === "undefined") return () => cancelAnimationFrame(raf);
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
    };
  }, [measure]);

  // Autre contenu (onglet) : retour au début de la rangée, sans animation
  useEffect(() => {
    const el = ref.current;
    if (!el || resetKey === undefined) return;
    el.scrollLeft = 0;
    measure();
  }, [resetKey, measure]);

  const scrollBy = (dir: 1 | -1) => {
    const el = ref.current;
    if (!el) return;
    const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    el.scrollBy({ left: dir * el.clientWidth * 0.9, behavior: reduce ? "auto" : "smooth" });
  };

  return (
    <section className={styles.shelf} aria-labelledby={id}>
      <div className={styles.head}>
        <div className={styles.headText}>
          <h2 id={id} className="section-title">
            {heading}
          </h2>
          {sub ? <p className={styles.sub}>{sub}</p> : null}
        </div>
        <div className={styles.headSide}>
          {action}
          {edges.left || edges.right ? (
            <span className={styles.arrows}>
              <button type="button" className={styles.arrow} onClick={() => scrollBy(-1)} disabled={!edges.left} aria-label={t("scrollLeft", { label })}>
                <Icon name="chevronLeft" size={18} strokeWidth={2.4} />
              </button>
              <button type="button" className={styles.arrow} onClick={() => scrollBy(1)} disabled={!edges.right} aria-label={t("scrollRight", { label })}>
                <Icon name="chevronRight" size={18} strokeWidth={2.4} />
              </button>
            </span>
          ) : null}
        </div>
      </div>
      {toolbar}
      <div id={trackId} className={`${styles.track} ${styles[size]}`} role="list" ref={ref} onScroll={measure} aria-busy={busy || undefined}>
        {children}
      </div>
    </section>
  );
}
