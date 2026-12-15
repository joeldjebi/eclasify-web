import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { formatCount, formatDuration, seriesKind } from "@/lib/format";
import type { OrganizationCard, PreacherCard, PreacherRef, SeriesCard, Teaching } from "@/lib/types";
import { ContentLangBadge } from "./ContentLangBadge";
import { Avatar, Cover } from "./Cover";
import { Icon } from "./Icon";
import { PlayButton } from "./PlayButton";
import styles from "./Cards.module.css";

export type CardRatio = "square" | "wide";

/** Rangée uniforme : 16:9 si la rangée ne contient que des vidéos, sinon carrées (comme l'app). */
export function ratioFor(items: Teaching[]): CardRatio {
  return items.length > 0 && items.every((t) => t.mediaKind === "VIDEO") ? "wide" : "square";
}

/** Carte de pochette façon Apple : pochette arrondie, titre sur 2 lignes, sous-titre gris, lecture au survol. */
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
  const locale = useLocale();
  const src = ratio === "wide" ? t.coverWideUrl ?? t.coverUrl : t.coverUrl ?? t.coverWideUrl;
  const dur = formatDuration(t.durationSec, locale);
  return (
    <article className={styles.card} data-ratio={ratio}>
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
          <ContentLangBadge language={t.language} className={styles.lang} />
          {t.preacher?.name ?? t.branch.organization.name}
          {t.preacher ? <> · {t.branch.organization.acronym ?? t.branch.organization.name}</> : null}
        </p>
      </Link>
      <PlayButton teaching={t} queue={queue} className={styles.play} size={18} />
    </article>
  );
}

/** Ligne d'une liste d'épisodes (façon Podcasts) : pochette, titre, méta grise, filet fin entre les lignes. */
export function TeachingRow({ teaching: t, index, queue, extra }: { teaching: Teaching; index?: number; queue?: Teaching[]; extra?: React.ReactNode }) {
  const locale = useLocale();
  const tc = useTranslations("Cards");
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
          <ContentLangBadge language={t.language} className={styles.lang} />
          {t.preacher?.name ?? t.branch.organization.name} · {t.branch.organization.acronym ?? t.branch.organization.name}
          {t.durationSec ? ` · ${formatDuration(t.durationSec, locale)}` : ""}
          {t.mediaKind === "VIDEO" ? ` · ${tc("video")}` : ""}
        </span>
      </Link>
      {extra}
    </div>
  );
}

/** Pasteur : grand avatar rond (comme les artistes d'une app de musique), nom, titre ou église. */
export function PreacherTile({ preacher: p }: { preacher: PreacherCard | PreacherRef }) {
  const church = "churches" in p ? p.churches[0] : undefined;
  const tc = useTranslations("Cards");
  return (
    <Link href={`/p/${p.id}`} className={styles.person} prefetch={false}>
      <span className={styles.personArt}>
        <Avatar src={p.avatarUrl} name={p.name} size={160} />
      </span>
      <span className={styles.personName}>{p.name}</span>
      <span className={styles.meta}>
        {p.title ?? church?.acronym ?? church?.name ?? tc("preacher")}
      </span>
    </Link>
  );
}

/** Église : ligne (logo rond, nom ✓, abonnés) ou, en rangée, grand logo rond (`circle`). */
export function ChurchTile({ org, variant = "row" }: { org: OrganizationCard; variant?: "row" | "circle" }) {
  const tc = useTranslations("Cards");
  const common = useTranslations("Common");
  const locale = useLocale();
  const followers = common("followers", { count: org.followerCount ?? 0, n: formatCount(org.followerCount ?? 0, locale) });
  if (variant === "circle") {
    return (
      <Link href={`/e/${org.slug}`} className={styles.person} prefetch={false}>
        <span className={styles.personArt}>
          <Avatar src={org.logoUrl} name={org.acronym ?? org.name} size={160} />
        </span>
        <span className={styles.personName}>
          {org.name} <Icon name="verified" size={14} filled className={styles.verified} title={tc("verifiedChurch")} />
        </span>
        <span className={styles.meta}>{followers}</span>
      </Link>
    );
  }
  return (
    <Link href={`/e/${org.slug}`} className={styles.church} prefetch={false}>
      <Avatar src={org.logoUrl} name={org.acronym ?? org.name} size={56} />
      <span className={styles.churchBody}>
        <span className={styles.personName}>
          {org.name} <Icon name="verified" size={15} filled className={styles.verified} title={tc("verifiedChurch")} />
        </span>
        <span className={styles.meta}>{followers}</span>
      </span>
    </Link>
  );
}

export function SeriesTile({ series: s, cover, subtitle }: { series: SeriesCard; cover?: string | null; subtitle?: string }) {
  const common = useTranslations("Common");
  const kind = common(`seriesType.${seriesKind(s.type)}`);
  return (
    <Link href={`/serie/${s.id}`} className={styles.card} prefetch={false}>
      <div className={styles.media}>
        <Cover src={cover ?? s.coverUrl ?? s.coverWideUrl} title={s.title} />
        <span className={styles.badge}>{kind}</span>
      </div>
      <h3 className={styles.title}>{s.title}</h3>
      <p className={styles.meta}>
        <ContentLangBadge language={s.language} className={styles.lang} />
        {subtitle ?? s.organization?.name ?? kind}
      </p>
    </Link>
  );
}
