import Link from "next/link";
import { liveStatusLabel, platformLabel, type LivePublic } from "@/lib/lives";
import { Avatar, coverGradient } from "../Cover";
import { Icon, type IconName } from "../Icon";
import styles from "./Live.module.css";

export const PLATFORM_ICON: Record<LivePublic["platform"], IconName> = { YOUTUBE: "youtube", FACEBOOK: "facebook", TIKTOK: "tiktok" };

/** Dégradé stable dérivé du nom de l'église (fond de la vignette), comme les pochettes générées. */
export function liveBackground(seed: string): string {
  return coverGradient(seed);
}

/** Badge de statut : « LIVE » (rouge), « Programmé · … », « Terminé ». `now` absent : date masquée (rendu serveur). */
export function LiveBadge({ live, now }: { live: Pick<LivePublic, "status" | "scheduledAt">; now: Date | null }) {
  if (live.status === "LIVE") return <span className={styles.badgeLive}>LIVE</span>;
  if (live.status === "ENDED") return <span className={styles.badgeEnded}>Terminé</span>;
  return <span className={styles.badgeSoon}>{now ? liveStatusLabel(live, now) : "Programmé"}</span>;
}

/** Carte d'un live (rangée « En direct », page église). */
export function LiveCard({ live, now, showOrg = true }: { live: LivePublic; now: Date | null; showOrg?: boolean }) {
  const sub = live.status === "SCHEDULED" ? (now ? liveStatusLabel(live, now) : "Programmé") : live.status === "LIVE" ? `En direct sur ${platformLabel(live.platform)}` : "Terminé";
  return (
    <Link href={`/live/${live.id}`} className={styles.card} prefetch={false}>
      <span className={styles.thumb} style={{ background: liveBackground(live.org.name) }}>
        <span className={styles.thumbLogo}>
          <Avatar src={live.org.logoUrl} name={live.org.acronym ?? live.org.name} size={64} />
        </span>
        <span className={styles.thumbBadge}>
          <LiveBadge live={live} now={now} />
        </span>
        <span className={styles.thumbPlatform}>
          <Icon name={PLATFORM_ICON[live.platform]} size={18} title={platformLabel(live.platform)} />
        </span>
      </span>
      <span className={styles.cardMeta}>
        {showOrg ? <Avatar src={live.org.logoUrl} name={live.org.acronym ?? live.org.name} size={36} /> : null}
        <span className={styles.cardText}>
          <span className={styles.cardTitle}>{live.title}</span>
          {showOrg ? <span className={styles.cardSub}>{live.org.name}</span> : null}
          <span className={styles.cardSub}>{sub}</span>
        </span>
      </span>
    </Link>
  );
}
