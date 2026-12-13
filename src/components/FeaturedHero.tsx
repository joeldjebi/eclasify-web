import Link from "next/link";
import { formatDuration, seriesLabel } from "@/lib/format";
import type { Teaching } from "@/lib/types";
import { Cover } from "./Cover";
import { PlayButton } from "./PlayButton";
import styles from "./Home.module.css";

export function FeaturedHero({ teaching: t, queue }: { teaching: Teaching; queue?: Teaching[] }) {
  const label = t.series ? `À LA UNE · ${seriesLabel(t.series.type).toUpperCase()}` : "À LA UNE";
  return (
    <section className={`section ${styles.hero}`} aria-labelledby="a-la-une">
      <div className={styles.heroBody}>
        <span className={styles.heroLabel}>{label}</span>
        <h2 id="a-la-une" className={styles.heroTitle}>
          <Link href={`/t/${t.id}`}>{t.title}</Link>
        </h2>
        <p className={styles.heroMeta}>
          {t.preacher?.name ? `${t.preacher.name} · ` : ""}
          {t.branch.organization.name}
          {t.durationSec ? ` · ${formatDuration(t.durationSec)}` : ""}
          {t.mediaKind === "VIDEO" ? " · Vidéo" : " · Audio"}
        </p>
        <div className={styles.heroActions}>
          <PlayButton teaching={t} queue={queue} className="btn btn-gold" label={t.mediaKind === "VIDEO" ? "Regarder" : "Écouter"} size={18} />
          <Link href={`/t/${t.id}`} className={`btn ${styles.heroBtnSoft}`}>
            Voir le message
          </Link>
        </div>
      </div>
      <Link href={`/t/${t.id}`} className={styles.heroArt} tabIndex={-1} aria-hidden="true">
        <Cover src={t.coverWideUrl ?? t.coverUrl} title={t.title} ratio="wide" priority rounded={false} />
      </Link>
    </section>
  );
}
