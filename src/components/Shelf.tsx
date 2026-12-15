import { Carousel, type CarouselSize } from "./Carousel";
import { TitleLink } from "./SeeAll";
import styles from "./Shelf.module.css";

/**
 * Étagère horizontale façon Apple (défilement natif, accrochage, flèches discrètes) ; cartes de
 * taille uniforme. Avec `href`, le titre devient « Titre › » vers la page dédiée.
 */
export function Shelf({
  title,
  href,
  children,
  size = "md",
  id,
  sub,
  action,
  toolbar,
  resetKey,
  trackId,
  busy,
}: {
  title: string;
  href?: string;
  children: React.ReactNode;
  size?: CarouselSize;
  id?: string;
  sub?: React.ReactNode;
  action?: React.ReactNode;
  toolbar?: React.ReactNode;
  resetKey?: string;
  trackId?: string;
  busy?: boolean;
}) {
  const headingId = id ?? `shelf-${title.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`;
  return (
    <Carousel id={headingId} heading={href ? <TitleLink href={href}>{title}</TitleLink> : title} size={size} label={title} sub={sub} action={action} toolbar={toolbar} resetKey={resetKey} trackId={trackId} busy={busy}>
      {children}
    </Carousel>
  );
}

export function ShelfItem({ children }: { children: React.ReactNode }) {
  return (
    <div role="listitem" className={styles.item}>
      {children}
    </div>
  );
}

/** Grille aérée (pages Explorer, Pasteur, Église…). */
export function Grid({ children, size = "md" }: { children: React.ReactNode; size?: "sm" | "md" | "wide" | "person" | "church" }) {
  return <div className={`${styles.grid} ${styles["g_" + size]}`}>{children}</div>;
}
