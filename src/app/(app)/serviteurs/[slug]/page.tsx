import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import type { Locale } from "@/i18n/config";
import { SeriesTile, TeachingCard, ratioFor } from "@/components/Cards";
import { Avatar } from "@/components/Cover";
import { HeroBackdrop } from "@/components/HeroBackdrop";
import { Grid } from "@/components/Shelf";
import { Icon } from "@/components/Icon";
import styles from "@/components/Page.module.css";
import { ServantActions } from "@/components/servants/ServantActions";
import { TypeBadge, VerifiedBadge } from "@/components/servants/ServantCard";
import { getServant, getTeachings } from "@/lib/api-server";
import { formatCount, truncate } from "@/lib/format";
import { safeExternalUrl } from "@/lib/lives";
import { SERVANT_LINK_KEYS, type ServantDetail } from "@/lib/servants";

type Props = { params: Promise<{ slug: string }> };
export const revalidate = 300;

const valid = (slug: string) => /^[\w-]{1,100}$/.test(slug);
const load = async (slug: string) => (valid(slug) ? getServant(slug) : null);

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const s = await load((await params).slug);
  const t = await getTranslations("Servants.page");
  if (!s) return { title: t("notFound"), robots: { index: false } };
  const description = truncate(s.bio || t("description", { name: s.displayName, type: s.type.name }), 180);
  const title = `${s.displayName} · ${s.type.name}`;
  return {
    title,
    description,
    alternates: { canonical: `/serviteurs/${s.slug}` },
    openGraph: { type: "profile", title, description, url: `/serviteurs/${s.slug}` },
    twitter: { card: "summary", title, description },
  };
}

const LINK_ICONS: Partial<Record<(typeof SERVANT_LINK_KEYS)[number], "facebook" | "youtube" | "tiktok" | "globe">> = {
  facebook: "facebook",
  youtube: "youtube",
  tiktok: "tiktok",
  website: "globe",
};

export default async function ServiteurPage({ params }: Props) {
  const { slug } = await params;
  const s: ServantDetail | null = await load(slug);
  if (!s) notFound();
  const t = await getTranslations("Servants.page");
  const tl = await getTranslations("Servants.form.link");
  const locale = (await getLocale()) as Locale;
  const messages = (await getTeachings({ servantId: s.id, limit: 24 }))?.items ?? [];
  const playable = messages.filter((m) => m.mediaKind);
  const ratio = ratioFor(messages);
  const series = [...(s.series ?? []), ...(s.podcasts ?? [])];
  const links = SERVANT_LINK_KEYS.map((k) => ({ key: k, href: safeExternalUrl(s.links?.[k]) })).filter((l) => l.href);
  const place = [s.city, s.country.name].filter(Boolean).join(", ");
  return (
    <div className="page">
      <header className={styles.profile}>
        <HeroBackdrop src={s.photoUrl} seed={s.displayName} />
        <span className={styles.heroAvatar}>
          <Avatar src={s.photoUrl} name={s.displayName} size={180} />
        </span>
        <div className={styles.profileBody}>
          <span className={styles.profileKicker}>
            <TypeBadge type={s.type} />
            {s.verified ? <VerifiedBadge /> : null}
          </span>
          <h1 className={styles.profileName}>{s.displayName}</h1>
          {place ? <p className="muted">{place}</p> : null}
          {s.stats ? <p className="muted">{t("statsMessages", { count: s.stats.teachings, n: formatCount(s.stats.teachings, locale) })}</p> : null}
          <div className={styles.profileActions}>
            <ServantActions id={s.id} slug={s.slug} followers={s.followers} />
          </div>
        </div>
      </header>

      <section id="messages" className="section" aria-labelledby="srv-messages">
        <h2 id="srv-messages" className="section-title" style={{ marginBottom: 14 }}>
          {t("messages")}
        </h2>
        {messages.length > 0 ? (
          <Grid size={ratio === "wide" ? "wide" : "md"}>
            {messages.map((m) => (
              <TeachingCard key={m.id} teaching={m} ratio={ratio} queue={playable} />
            ))}
          </Grid>
        ) : (
          <p className="muted">{t("noMessages")}</p>
        )}
      </section>

      {series.length > 0 ? (
        <section id="series" className="section" aria-labelledby="srv-series">
          <h2 id="srv-series" className="section-title" style={{ marginBottom: 14 }}>
            {t("seriesPodcasts")}
          </h2>
          <Grid size="md">
            {series.map((x) => (
              <SeriesTile key={x.id} series={x} subtitle={t("episodes", { count: x.episodeCount, n: formatCount(x.episodeCount, locale) })} />
            ))}
          </Grid>
        </section>
      ) : null}

      {s.bio ? (
        <section className="section" aria-labelledby="srv-apropos">
          <h2 id="srv-apropos" className="section-title" style={{ marginBottom: 14 }}>
            {t("about")}
          </h2>
          <p style={{ whiteSpace: "pre-line", maxWidth: 720 }}>{s.bio}</p>
        </section>
      ) : null}

      {links.length > 0 ? (
        <section className="section" aria-label={t("links")}>
          <h2 className="section-title" style={{ marginBottom: 14 }}>
            {t("links")}
          </h2>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
            {links.map((l) => (
              <a key={l.key} href={l.href!} target="_blank" rel="noopener noreferrer nofollow" className="btn btn-soft btn-sm">
                <Icon name={LINK_ICONS[l.key] ?? "link"} size={18} /> {tl(l.key)}
              </a>
            ))}
          </div>
        </section>
      ) : null}

      <p className="muted" style={{ marginTop: 32 }}>
        <Link href="/serviteurs" className="accent-text">
          {t("back")}
        </Link>
      </p>
    </div>
  );
}
