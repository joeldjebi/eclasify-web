import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { TeachingRow } from "@/components/Cards";
import { Cover } from "@/components/Cover";
import { HeroBackdrop } from "@/components/HeroBackdrop";
import { PlayButton } from "@/components/PlayButton";
import styles from "@/components/Page.module.css";
import { getSeries, isUuid } from "@/lib/api-server";
import { formatDuration, plural, seriesLabel, truncate } from "@/lib/format";

type Props = { params: Promise<{ id: string }> };
export const revalidate = 120;

const load = async (id: string) => (isUuid(id) ? getSeries(id) : null);

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const s = await load((await params).id);
  if (!s) return { title: "Série introuvable", robots: { index: false } };
  const description = truncate(s.description || `${seriesLabel(s.type)} de ${s.branch.organization.name} sur Eclesify.`, 180);
  return { title: s.title, description, alternates: { canonical: `/serie/${s.id}` }, openGraph: { title: s.title, description } };
}

export default async function SeriesPage({ params }: Props) {
  const s = await load((await params).id);
  if (!s) notFound();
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
          <span className={styles.profileKicker}>{seriesLabel(s.type)}</span>
          <h1 className={styles.profileName}>{s.title}</h1>
          <p className="muted">
            <Link href={`/e/${s.branch.organization.slug}`} className="accent-text">
              {s.branch.organization.name}
            </Link>
            {" · "}
            {plural(eps.length, "épisode", "épisodes")}
            {total ? ` · ${formatDuration(total)}` : ""}
          </p>
          {s.description ? <p className={styles.about}>{s.description}</p> : null}
          {first ? (
            <div className={styles.profileActions}>
              <PlayButton teaching={first} queue={eps.slice(1)} className="btn btn-primary" label="Lire depuis le début" size={18} />
            </div>
          ) : null}
        </div>
      </header>
      <section className="section" aria-labelledby="ep-t">
        <h2 id="ep-t" className="section-title" style={{ marginBottom: 10 }}>
          Épisodes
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
