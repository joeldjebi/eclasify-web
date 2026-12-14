import { TitleLink } from "./SeeAll";
import styles from "./Shelf.module.css";

/**
 * Étagère horizontale (défilement natif, accrochage) ; cartes de taille uniforme.
 * Avec `href`, le titre devient « Titre › » vers la page dédiée.
 */
export function Shelf({
  title,
  href,
  children,
  size = "md",
  id,
}: {
  title: string;
  href?: string;
  children: React.ReactNode;
  size?: "sm" | "md" | "lg" | "wide" | "person";
  id?: string;
}) {
  const headingId = id ?? `shelf-${title.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`;
  return (
    <section className="section" aria-labelledby={headingId}>
      <div className="section-head">
        <h2 id={headingId} className="section-title">
          {href ? <TitleLink href={href}>{title}</TitleLink> : title}
        </h2>
      </div>
      <div className={`${styles.track} ${styles[size]}`} role="list">
        {children}
      </div>
    </section>
  );
}

export function ShelfItem({ children }: { children: React.ReactNode }) {
  return (
    <div role="listitem" className={styles.item}>
      {children}
    </div>
  );
}

/** Grille responsive (pages Explorer, Pasteur, Église…). */
export function Grid({ children, size = "md" }: { children: React.ReactNode; size?: "sm" | "md" | "wide" | "person" | "church" }) {
  return <div className={`${styles.grid} ${styles["g_" + size]}`}>{children}</div>;
}
