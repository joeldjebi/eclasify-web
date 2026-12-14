import Link from "next/link";
import { formatDuration, plural, seriesLabel } from "@/lib/format";
import type { OrganizationCard, PreacherCard, PreacherRef, SeriesCard, Teaching } from "@/lib/types";
import { Avatar, Cover } from "./Cover";
import { Icon } from "./Icon";
import { PlayButton } from "./PlayButton";
import styles from "./Cards.module.css";

export type CardRatio = "square" | "wide";

/** Rangée uniforme : 16:9 si la rangée ne contient que des vidéos, sinon carrées (comme l'app). */
export function ratioFor(items: Teaching[]): CardRatio {
  return items.length > 0 && items.every((t) => t.mediaKind === "VIDEO") ? "wide" : "square";
}

export function TeachingCard({
  teaching: t,
  ratio = "square",
  queue,
  rank,
  progress,
  priority,
}: {
  teaching: Teaching;
  ratio?: CardRatio;
  queue?: Teaching[];
  rank?: number;
  progress?: number;
  priority?: boolean;
}) {
  const src = ratio === "wide" ? t.coverWideUrl ?? t.coverUrl : t.coverUrl ?? t.coverWideUrl;
  const dur = formatDuration(t.durationSec);
  return (
    <article className={styles.card}>
      <Link href={`/t/${t.id}`} className={styles.cardLink} prefetch={false}>
        <div className={styles.media}>
          <Cover src={src} title={t.title} ratio={ratio} priority={priority} />
          {dur ? (
            <span className={styles.badge}>
              {t.mediaKind === "VIDEO" ? <Icon name="video" size={12} /> : null}
              {dur}
            </span>
          ) : null}
          {rank ? <span className={styles.rank}>{rank}</span> : null}
          {progress !== undefined && progress > 0 ? (
            <span className={styles.progress} aria-hidden="true">
              <span style={{ width: `${Math.min(100, Math.max(3, progress * 100))}%` }} />
            </span>
          ) : null}
        </div>
        <h3 className={styles.title}>{t.title}</h3>
        <p className={styles.meta}>
          {t.preacher?.name ?? t.branch.organization.name}
          {t.preacher ? <> · {t.branch.organization.acronym ?? t.branch.organization.name}</> : null}
        </p>
      </Link>
      <PlayButton teaching={t} queue={queue} className={styles.play} size={18} />
    </article>
  );
}

export function TeachingRow({ teaching: t, index, queue, extra }: { teaching: Teaching; index?: number; queue?: Teaching[]; extra?: React.ReactNode }) {
  return (
    <div className={styles.row}>
      {index !== undefined ? <span className={styles.rowIndex}>{index}</span> : null}
      <div className={styles.rowCover}>
        <Cover src={t.coverUrl ?? t.coverWideUrl} title={t.title} />
        <PlayButton teaching={t} queue={queue} className={styles.rowPlay} size={16} />
      </div>
      <Link href={`/t/${t.id}`} className={styles.rowBody} prefetch={false}>
        <span className={styles.rowTitle}>{t.title}</span>
        <span className={styles.meta}>
          {t.preacher?.name ?? t.branch.organization.name} · {t.branch.organization.acronym ?? t.branch.organization.name}
          {t.durationSec ? ` · ${formatDuration(t.durationSec)}` : ""}
          {t.mediaKind === "VIDEO" ? " · Vidéo" : ""}
        </span>
      </Link>
      {extra}
    </div>
  );
}

export function PreacherTile({ preacher: p }: { preacher: PreacherCard | PreacherRef }) {
  const church = "churches" in p ? p.churches[0] : undefined;
  return (
    <Link href={`/p/${p.id}`} className={styles.person} prefetch={false}>
      <Avatar src={p.avatarUrl} name={p.name} size={112} />
      <span className={styles.personName}>{p.name}</span>
      <span className={styles.meta}>
        {p.title ?? church?.acronym ?? church?.name ?? "Prédicateur"}
      </span>
    </Link>
  );
}

export function ChurchTile({ org }: { org: OrganizationCard }) {
  return (
    <Link href={`/e/${org.slug}`} className={styles.church} prefetch={false}>
      <Avatar src={org.logoUrl} name={org.acronym ?? org.name} size={56} />
      <span className={styles.churchBody}>
        <span className={styles.personName}>
          {org.name} <Icon name="verified" size={15} filled className={styles.verified} title="Église vérifiée" />
        </span>
        <span className={styles.meta}>{plural(org.followerCount ?? 0, "abonné", "abonnés")}</span>
      </span>
    </Link>
  );
}

export function SeriesTile({ series: s, cover, subtitle }: { series: SeriesCard; cover?: string | null; subtitle?: string }) {
  return (
    <Link href={`/serie/${s.id}`} className={styles.card} prefetch={false}>
      <div className={styles.media}>
        <Cover src={cover ?? s.coverUrl ?? s.coverWideUrl} title={s.title} />
        <span className={styles.badge}>{seriesLabel(s.type)}</span>
      </div>
      <h3 className={styles.title}>{s.title}</h3>
      <p className={styles.meta}>{subtitle ?? s.organization?.name ?? seriesLabel(s.type)}</p>
    </Link>
  );
}
