import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { TeachingRow } from "@/components/Cards";
import { Comments } from "@/components/Comments";
import { TeachingView } from "@/components/TeachingView";
import styles from "@/components/Page.module.css";
import { getComments, getSeries, getTeaching, getTeachings, isUuid } from "@/lib/api-server";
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
  if (!t) return { title: "Message introuvable", robots: { index: false } };
  const by = [t.preacher?.name, t.branch.organization.name].filter(Boolean).join(" · ");
  const description = truncate(t.description || `${t.mediaKind === "VIDEO" ? "Regardez" : "Écoutez"} « ${t.title} »${by ? `, par ${by}` : ""}, sur Eclesify.`, 180);
  return {
    title: `${t.title}${t.preacher ? ` · ${t.preacher.name}` : ""}`,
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

  const [series, comments, byPreacher] = await Promise.all([
    t.series ? getSeries(t.series.id) : Promise.resolve(null),
    t.commentsEnabled ? getComments(t.id) : Promise.resolve(null),
    t.preacher ? getTeachings({ preacherId: t.preacher.id, limit: 12 }) : getTeachings({ organizationId: t.branch.organization.id, limit: 12 }),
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

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": t.mediaKind === "VIDEO" ? "VideoObject" : "AudioObject",
    name: t.title,
    description: truncate(t.description, 300) || t.title,
    uploadDate: t.publishedAt ?? undefined,
    thumbnailUrl: t.coverWideUrl ?? t.coverUrl ?? `${SITE_URL}/opengraph-image.png`,
    duration: t.durationSec ? `PT${Math.round(t.durationSec)}S` : undefined,
    inLanguage: "fr",
    author: t.preacher ? { "@type": "Person", name: t.preacher.name } : undefined,
    publisher: { "@type": "Organization", name: t.branch.organization.name },
  };

  return (
    <div className={`page ${styles.watch}`}>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
      <div className={styles.watchMain}>
        <TeachingView teaching={t} upNext={upNext} />
        <div className={styles.watchComments}>
          <Comments teachingId={t.id} initial={comments} enabled={t.commentsEnabled} />
        </div>
      </div>
      <aside className={styles.watchAside} aria-labelledby="a-suivre">
        {series && episodes.length > 1 ? (
          <>
            <h2 id="a-suivre" className={styles.asideTitle}>
              Épisodes · {series.title}
            </h2>
            <div className={styles.list}>
              {episodes.map((e) => (
                <TeachingRow
                  key={e.id}
                  teaching={e}
                  index={e.episodeNumber ?? undefined}
                  queue={episodes.slice(episodes.indexOf(e) + 1)}
                  extra={e.id === t.id ? <span className={styles.nowTag}>En cours</span> : undefined}
                />
              ))}
            </div>
          </>
        ) : upNext.length > 0 ? (
          <>
            <h2 id="a-suivre" className={styles.asideTitle}>
              À suivre
            </h2>
            <div className={styles.list}>
              {upNext.slice(0, 12).map((e, i) => (
                <TeachingRow key={e.id} teaching={e} queue={upNext.slice(i + 1)} />
              ))}
            </div>
          </>
        ) : null}
      </aside>
    </div>
  );
}
