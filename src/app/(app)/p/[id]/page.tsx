import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import type { Locale } from "@/i18n/config";
import { SeriesTile, TeachingCard, ratioFor } from "@/components/Cards";
import { Avatar } from "@/components/Cover";
import { Icon } from "@/components/Icon";
import { PlayButton } from "@/components/PlayButton";
import { ProfileFollow } from "@/components/ProfileFollow";
import { HeroBackdrop } from "@/components/HeroBackdrop";
import { Grid } from "@/components/Shelf";
import styles from "@/components/Page.module.css";
import { dailyShuffle } from "@/lib/impact";
import { subSeed } from "@/lib/visit-seed";
import { getPreacher, isUuid, visitSeed } from "@/lib/api-server";
import { formatCount, truncate } from "@/lib/format";

type Props = { params: Promise<{ id: string }> };
export const revalidate = 120;

const load = async (id: string) => (isUuid(id) ? getPreacher(id) : null);

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const p = await load((await params).id);
  const tr = await getTranslations("PastorPage");
  if (!p) return { title: tr("notFound"), robots: { index: false } };
  const church = p.churches[0]?.name;
  const description = truncate(p.bio || (church ? tr("descriptionChurch", { name: p.name, church }) : tr("description", { name: p.name })), 180);
  return {
    title: p.name,
    description,
    alternates: { canonical: `/p/${p.id}` },
    openGraph: { type: "profile", title: p.name, description, images: p.avatarUrl ? [{ url: p.avatarUrl }] : undefined },
  };
}

export default async function PreacherPage({ params }: Props) {
  const { id } = await params;
  const p = await load(id);
  if (!p) notFound();
  const [tr, tc, locale] = await Promise.all([getTranslations("PastorPage"), getTranslations("Common"), getLocale() as Promise<Locale>]);
  // « Derniers messages » du pasteur : ordre par date conservé ; ses séries tournent à chaque visite
  const series = dailyShuffle(p.series, subSeed(await visitSeed(), "series"));
  const items = p.teachings.filter((t) => t.mediaKind);
  const ratio = ratioFor(items);
  const latest = items[0];
  return (
    <div className="page">
      <header className={styles.profile}>
        <HeroBackdrop src={p.avatarUrl} seed={p.name} />
        <span className={styles.heroAvatar}>
          <Avatar src={p.avatarUrl} name={p.name} size={180} />
        </span>
        <div className={styles.profileBody}>
          <span className={styles.profileKicker}>{p.title ?? tr("preacher")}</span>
          <h1 className={styles.profileName}>{p.name}</h1>
          <p className="muted">
            {p.churches.map((c, i) => (
              <span key={c.id}>
                {i > 0 ? " · " : ""}
                <Link href={`/e/${c.slug}`} className="accent-text">
                  {c.name}
                </Link>
                {c.verified ? <Icon name="verified" size={14} filled className="verified" title={tr("verifiedChurch")} /> : null}
              </span>
            ))}
            {" · "}
            {tc("messages", { count: p.teachingCount, n: formatCount(p.teachingCount, locale) })}
          </p>
          <div className={styles.profileActions}>
            <ProfileFollow kind="preachers" id={p.id} detailPath={`catalog/preachers/${p.id}`} followerCount={p.followerCount} />
            {latest ? (
              <PlayButton teaching={latest} queue={items.slice(1)} className="btn btn-primary" label={tr("listen")} size={18} />
            ) : null}
            {latest ? (
              <Link href={`/semer/${latest.id}`} className="btn btn-soft">
                <Icon name="seed" size={18} /> {tr("sow")}
              </Link>
            ) : null}
          </div>
        </div>
      </header>

      <nav className={styles.tabs} aria-label={tr("sections")}>
        <a href="#messages" className="chip">{tr("messages")}</a>
        {series.length > 0 ? <a href="#series" className="chip">{tr("series")}</a> : null}
        {p.bio ? <a href="#a-propos" className="chip">{tr("about")}</a> : null}
      </nav>

      <section id="messages" className="section" aria-labelledby="messages-t">
        <h2 id="messages-t" className="section-title" style={{ marginBottom: 14 }}>
          {tr("messages")}
        </h2>
        {items.length > 0 ? (
          <Grid size={ratio === "wide" ? "wide" : "md"}>
            {items.map((t) => (
              <TeachingCard key={t.id} teaching={t} ratio={ratio} queue={items} />
            ))}
          </Grid>
        ) : (
          <p className="muted">{tr("empty")}</p>
        )}
      </section>

      {series.length > 0 ? (
        <section id="series" className="section" aria-labelledby="series-t">
          <h2 id="series-t" className="section-title" style={{ marginBottom: 14 }}>
            {tr("seriesPodcasts")}
          </h2>
          <Grid size="md">
            {series.map((s) => (
              <SeriesTile key={s.id} series={s} />
            ))}
          </Grid>
        </section>
      ) : null}

      {p.bio ? (
        <section id="a-propos" className="section" aria-labelledby="apropos-t">
          <h2 id="apropos-t" className="section-title" style={{ marginBottom: 10 }}>
            {tr("about")}
          </h2>
          <p className={styles.about}>{p.bio}</p>
        </section>
      ) : null}
    </div>
  );
}
