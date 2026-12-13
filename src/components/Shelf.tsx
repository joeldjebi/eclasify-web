import Link from "next/link";
import styles from "./Shelf.module.css";

/** Étagère horizontale (défilement natif, accrochage) ; cartes de taille uniforme. */
export function Shelf({
  title,
  href,
  linkLabel = "Tout voir",
  children,
  size = "md",
  id,
}: {
  title: string;
  href?: string;
  linkLabel?: string;
  children: React.ReactNode;
  size?: "sm" | "md" | "lg" | "wide" | "person";
  id?: string;
}) {
  const headingId = id ?? `shelf-${title.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`;
  return (
    <section className="section" aria-labelledby={headingId}>
      <div className="section-head">
        <h2 id={headingId} className="section-title">
          {title}
        </h2>
        {href ? (
          <Link href={href} className="section-link">
            {linkLabel}
          </Link>
        ) : null}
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
