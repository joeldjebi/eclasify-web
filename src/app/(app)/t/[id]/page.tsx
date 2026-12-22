import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { CompactCard } from "@/components/feed/VideoCard";
import { Comments } from "@/components/Comments";
import { ImpactProvider, ImpactSection } from "@/components/impact/Impact";
import { TeachingBookCard } from "@/components/TeachingBookCard";
import { TeachingView } from "@/components/TeachingView";
import styles from "@/components/Page.module.css";
import { getComments, getImpact, getPreacher, getSeries, getTeaching, getTeachingProducts, getTeachings, getTestimonies, isUuid } from "@/lib/api-server";
import { SITE_URL } from "@/lib/config";
import { truncate } from "@/lib/format";
import type { Teaching } from "@/lib/types";

type Props = { params: Promise<{ id: string }> };

export const revalidate = 60;

async function load(id: string) {
  if (!isUuid(id)) return null;
  return getTeaching(id);
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  const t = await load(id);
  const tr = await getTranslations("TeachingPage");
  if (!t) return { title: tr("notFound"), robots: { index: false } };
  const by = t.servant ? t.servant.displayName : [t.preacher?.name, t.branch.organization.name].filter(Boolean).join(" · ");
  const video = t.mediaKind === "VIDEO";
  const fallback = by
    ? tr(video ? "descWatch" : "descListen", { title: t.title, by })
    : tr(video ? "descWatchNoBy" : "descListenNoBy", { title: t.title });
  const description = truncate(t.description || fallback, 180);
  return {
    title: `${t.title}${t.servant ? ` · ${t.servant.displayName}` : t.preacher ? ` · ${t.preacher.name}` : ""}`,
    description,
    alternates: { canonical: `/t/${t.id}` },
    openGraph: {
      type: t.mediaKind === "VIDEO" ? "video.other" : "music.song",
      title: t.title,
      description,
      url: `${SITE_URL}/t/${t.id}`,
    },
    twitter: { card: "summary_large_image", title: t.title, description },
  };
}

export default async function TeachingPage({ params }: Props) {
  const { id } = await params;
  const t = await load(id);
  if (!t) notFound();
  const tr = await getTranslations("TeachingPage");

  const [series, comments, byPreacher, preacher, discover, impact, testimonies, books] = await Promise.all([
    t.series ? getSeries(t.series.id) : Promise.resolve(null),
    t.commentsEnabled ? getComments(t.id) : Promise.resolve(null),
    t.servant
      ? getTeachings({ servantId: t.servant.id, limit: 12 })
      : t.preacher
        ? getTeachings({ preacherId: t.preacher.id, limit: 12 })
        : getTeachings({ organizationId: t.branch.organization.id, limit: 12 }),
    // Un serviteur n'a pas de fiche pasteur : pas d'abonnés à lire ici
    t.preacher && !t.servant ? getPreacher(t.preacher.id) : Promise.resolve(null),
    getTeachings({ seed: `suivre-${t.id.slice(0, 8)}`, limit: 16 }),
    // « Ce message m'a aidé » : résumé public et témoignages publiés (relus par l'église)
    getImpact(t.id),
    getTestimonies(t.id),
    // « Le livre de ce message » : produits de la boutique liés à ce message
    getTeachingProducts(t.id),
  ]);

  // « À suivre » : épisodes suivants de la série, sinon autres messages du pasteur
  let upNext: Teaching[] = [];
  let episodes: Teaching[] = [];
  if (series) {
    episodes = series.teachings.filter((x) => x.mediaKind);
    const idx = episodes.findIndex((x) => x.id === t.id);
    upNext = idx >= 0 ? episodes.slice(idx + 1) : [];
  }
  const more = (byPreacher?.items ?? []).filter((x) => x.id !== t.id && x.mediaKind && !upNext.some((u) => u.id === x.id));
  if (upNext.length === 0) upNext = more;
  // Complété par d'autres messages du catalogue (ordre aléatoire stable), comme la colonne de YouTube
  const others = (discover?.items ?? []).filter((x) => x.id !== t.id && x.mediaKind && !upNext.some((u) => u.id === x.id) && !episodes.some((e) => e.id === x.id));
  const sideList = [...(series && episodes.length > 1 ? [] : upNext), ...others].slice(0, 20);

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": t.mediaKind === "VIDEO" ? "VideoObject" : "AudioObject",
    name: t.title,
    description: truncate(t.description, 300) || t.title,
    uploadDate: t.publishedAt ?? undefined,
    thumbnailUrl: t.coverWideUrl ?? t.coverUrl ?? `${SITE_URL}/opengraph-image.png`,
    duration: t.durationSec ? `PT${Math.round(t.durationSec)}S` : undefined,
    embedUrl: t.youtube ? `https://www.youtube.com/embed/${t.youtube.videoId}` : undefined,
    inLanguage: t.language ?? "fr",
    author: t.servant
      ? { "@type": "Person", name: t.servant.displayName, url: `${SITE_URL}/serviteurs/${t.servant.slug}` }
      : t.preacher
        ? { "@type": "Person", name: t.preacher.name }
        : undefined,
    // Un serviteur publie seul : pas d'église éditrice
    publisher: t.servant ? undefined : { "@type": "Organization", name: t.branch.organization.name },
  };

  return (
    <div className={styles.watch}>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
      <ImpactProvider teachingId={t.id} initial={{ helpedCount: impact?.helpedCount ?? t.helpedCount ?? 0, reasons: impact?.reasons ?? {}, mine: null }}>
        <div className={styles.watchMain}>
          <TeachingView teaching={t} upNext={upNext} followerCount={preacher?.followerCount ?? null} />
          <TeachingBookCard products={books?.items ?? []} />
          <ImpactSection initial={testimonies} now={new Date().toISOString()} />
          <div className={styles.watchComments}>
            <Comments teachingId={t.id} initial={comments} enabled={t.commentsEnabled} />
          </div>
        </div>
      </ImpactProvider>
      <aside className={styles.watchAside} aria-labelledby="a-suivre">
        {series && episodes.length > 1 ? (
          <section className={styles.episodes} aria-labelledby="episodes">
            <h2 id="episodes" className={styles.asideTitle}>
              {series.title}
              <span className={styles.asideSub}>
                {episodes.findIndex((e) => e.id === t.id) + 1} / {episodes.length}
              </span>
            </h2>
            <div className={styles.list}>
              {episodes.map((e, i) => (
                <CompactCard key={e.id} teaching={e} index={i + 1} active={e.id === t.id} />
              ))}
            </div>
          </section>
        ) : null}
        <h2 id="a-suivre" className={styles.asideTitle}>
          {tr("upNext")}
        </h2>
        <div className={styles.list}>
          {sideList.map((e) => (
            <CompactCard key={e.id} teaching={e} />
          ))}
        </div>
      </aside>
    </div>
  );
}
