import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { ContentLangBadge } from "@/components/ContentLangBadge";
import { TeachingRow } from "@/components/Cards";
import { Avatar, Cover } from "@/components/Cover";
import { HeroBackdrop } from "@/components/HeroBackdrop";
import { ShareButton } from "@/components/Engagement";
import { PlayButton } from "@/components/PlayButton";
import { SeriesTestimony } from "@/components/impact/SeriesTestimony";
import styles from "@/components/Page.module.css";
import { getSeries, isUuid } from "@/lib/api-server";
import type { Locale } from "@/i18n/config";
import { SITE_URL } from "@/lib/config";
import { formatCount, formatDuration, seriesKind, truncate } from "@/lib/format";

type Props = { params: Promise<{ id: string }> };
export const revalidate = 120;

const load = async (id: string) => (isUuid(id) ? getSeries(id) : null);

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const s = await load((await params).id);
  const [tr, tc] = await Promise.all([getTranslations("SeriesPage"), getTranslations("Common")]);
  if (!s) return { title: tr("notFound"), robots: { index: false } };
  const kind = tc(`seriesType.${seriesKind(s.type)}`);
  const description = truncate(s.description || tr("description", { kind, org: s.branch.organization.name }), 180);
  // Aperçu des liens (WhatsApp, Facebook…) : pochette de la série, sinon image du premier épisode, sinon image du site
  const image = s.coverWideUrl ?? s.coverUrl ?? s.teachings.find((t) => t.coverWideUrl ?? t.coverUrl)?.coverWideUrl ?? s.teachings.find((t) => t.coverUrl)?.coverUrl ?? `${SITE_URL}/opengraph-image.png`;
  return {
    title: s.title,
    description,
    alternates: { canonical: `/serie/${s.id}` },
    openGraph: { type: "website", title: s.title, description, url: `${SITE_URL}/serie/${s.id}`, images: [{ url: image }] },
    twitter: { card: "summary_large_image", title: s.title, description, images: [image] },
  };
}

export default async function SeriesPage({ params }: Props) {
  const s = await load((await params).id);
  if (!s) notFound();
  const [tr, tc, locale] = await Promise.all([getTranslations("SeriesPage"), getTranslations("Common"), getLocale() as Promise<Locale>]);
  const eps = s.teachings.filter((t) => t.mediaKind);
  const total = eps.reduce((a, t) => a + (t.durationSec ?? 0), 0);
  const first = eps[0];
  return (
    <div className="page">
      <header className={styles.profile}>
        <HeroBackdrop src={s.coverUrl ?? first?.coverUrl} seed={s.title} />
        <div className={styles.heroArt}>
          <Cover src={s.coverUrl ?? first?.coverUrl} title={s.title} priority />
        </div>
        <div className={styles.profileBody}>
          <span className={styles.profileKicker}>
            {tc(`seriesType.${seriesKind(s.type)}`)} <ContentLangBadge language={s.language} />
          </span>
          <h1 className={styles.profileName}>{s.title}</h1>
          <p className="muted">
            {s.servant ? (
              <Link href={`/serviteurs/${s.servant.slug}`} className="accent-text" style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
                <Avatar src={s.servant.photoUrl} name={s.servant.displayName} size={24} />
                {s.servant.displayName} · {s.servant.type.name}
              </Link>
            ) : (
              <Link href={`/e/${s.branch.organization.slug}`} className="accent-text">
                {s.branch.organization.name}
              </Link>
            )}
            {" · "}
            {tc("episodes", { count: eps.length, n: formatCount(eps.length, locale) })}
            {total ? ` · ${formatDuration(total, locale)}` : ""}
          </p>
          {s.description ? <p className={styles.about}>{s.description}</p> : null}
          <div className={styles.profileActions}>
            {first ? <PlayButton teaching={first} queue={eps.slice(1)} className="btn btn-primary" label={tr("playFromStart")} size={18} /> : null}
            <SeriesTestimony seriesId={s.id} />
            <ShareButton seriesId={s.id} seriesKind={seriesKind(s.type)} title={s.title} count={s.shareCount ?? 0} labelled />
          </div>
        </div>
      </header>
      <section className="section" aria-labelledby="ep-t">
        <h2 id="ep-t" className="section-title" style={{ marginBottom: 10 }}>
          {tr("episodes")}
        </h2>
        <div className={styles.list}>
          {eps.map((t, i) => (
            <TeachingRow key={t.id} teaching={t} index={t.episodeNumber ?? i + 1} queue={eps.slice(i + 1)} />
          ))}
        </div>
      </section>
    </div>
  );
}
