import Link from "next/link";
import { plural } from "@/lib/format";
import { Icon } from "./Icon";
import styles from "./SeeAll.module.css";

/** Titre de rangée cliquable : « Titre › », vers la page dédiée. */
export function TitleLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <Link href={href} className={styles.titleLink} prefetch={false}>
      {children}
      <Icon name="chevronRight" size={20} strokeWidth={2.5} className={styles.titleChevron} />
    </Link>
  );
}

/**
 * Tuile « Voir tout » placée en 11e position d'une rangée horizontale : même format que les cartes
 * de la rangée (`ratio` de la vignette), flèche ronde, libellé et total s'il est connu.
 */
export function SeeAllTile({
  href,
  total,
  ratio = "wide",
  unit = ["message", "messages"],
  label,
}: {
  href: string;
  total: number | null;
  ratio?: "wide" | "tall" | "square" | "round";
  unit?: [string, string];
  /** Nom de la rangée, pour les lecteurs d'écran */
  label?: string;
}) {
  const count = total !== null ? plural(total, unit[0], unit[1]) : null;
  return (
    <Link
      href={href}
      className={`${styles.tile} ${styles[ratio]}`}
      prefetch={false}
      aria-label={`Voir tout${label ? ` : ${label}` : ""}${count ? ` (${count})` : ""}`}
      data-see-all=""
    >
      <span className={styles.box}>
        <span className={styles.circle} aria-hidden="true">
          <Icon name="chevronRight" size={26} strokeWidth={2.5} />
        </span>
        <span className={styles.label}>Voir tout</span>
        {count ? <span className={styles.count}>{count}</span> : null}
      </span>
    </Link>
  );
}
