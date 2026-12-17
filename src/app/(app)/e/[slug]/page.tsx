import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { PreacherTile, SeriesTile, TeachingCard, ratioFor } from "@/components/Cards";
import { Avatar } from "@/components/Cover";
import { Icon } from "@/components/Icon";
import { PlayButton } from "@/components/PlayButton";
import { ProfileFollow } from "@/components/ProfileFollow";
import { HeroBackdrop } from "@/components/HeroBackdrop";
import { Grid } from "@/components/Shelf";
import { ChurchShop } from "@/components/ChurchShop";
import { ChurchLiveBadge, ChurchLives } from "@/components/live/ChurchLives";
import { PrayerWallFeed } from "@/components/prayer/PrayerWall";
import { LiveAlertButton } from "@/components/live/LiveAlertButton";
import styles from "@/components/Page.module.css";
import liveStyles from "@/components/live/Live.module.css";
import { dailyShuffle } from "@/lib/impact";
import { subSeed } from "@/lib/visit-seed";
import { getOrganization, getOrganizationLives, getShopProducts, getTeachings, visitSeed } from "@/lib/api-server";
import { truncate } from "@/lib/format";
import { safeExternalUrl, tiktokProfileUrl, visibleLives } from "@/lib/lives";

type Props = { params: Promise<{ slug: string }> };
export const revalidate = 120;

const valid = (slug: string) => /^[a-z0-9-]{1,120}$/i.test(slug);

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const o = valid(slug) ? await getOrganization(slug) : null;
  const tr = await getTranslations("ChurchPage");
  if (!o) return { title: tr("notFound"), robots: { index: false } };
  const description = truncate(o.description || tr("description", { name: o.name }), 180);
  return {
    title: o.name,
    description,
    alternates: { canonical: `/e/${o.slug}` },
    openGraph: { title: o.name, description, images: o.logoUrl ? [{ url: o.logoUrl }] : undefined },
  };
}

export default async function ChurchPage({ params }: Props) {
  const { slug } = await params;
  if (!valid(slug)) notFound();
  const o = await getOrganization(slug);
  if (!o) notFound();
  const tr = await getTranslations("ChurchPage");
  // Messages et séries de l'église : ordre aléatoire de la visite (les séries sont mélangées ici, la fiche reste en cache)
  const seed = await visitSeed();
  const [teachings, livesRes, shop] = await Promise.all([getTeachings({ organizationId: o.id, limit: 48, seed }), getOrganizationLives(o.id), getShopProducts(o.slug, { limit: 12 })]);
  const series = dailyShuffle(o.series, subSeed(seed, "series"));
  const lives = livesRes?.items ?? [];
  const hasLives = visibleLives(lives, new Date(), Number.POSITIVE_INFINITY).length > 0;
  const channels = [
    { key: "youtube", label: "YouTube", icon: "youtube" as const, href: safeExternalUrl(o.youtubeChannelUrl) },
    { key: "facebook", label: "Facebook", icon: "facebook" as const, href: safeExternalUrl(o.facebookPageUrl) },
    { key: "tiktok", label: "TikTok", icon: "tiktok" as const, href: tiktokProfileUrl(o.tiktokUsername) },
  ].filter((c) => c.href);
  const items = (teachings?.items ?? []).filter((t) => t.mediaKind);
  const ratio = ratioFor(items);
  const cities = [...new Set(o.branches.map((b) => b.city ?? b.name))].join(" · ");
  return (
    <div className="page">
      <header className={styles.profile}>
        <HeroBackdrop src={o.logoUrl} seed={o.name} />
        <span className={styles.heroAvatar}>
          <Avatar src={o.logoUrl} name={o.acronym ?? o.name} size={180} />
        </span>
        <div className={styles.profileBody}>
          <span className={styles.profileKicker}>
            {tr("verifiedChurch")} <Icon name="verified" size={14} filled className="verified" />
          </span>
          <h1 className={styles.profileName}>
            {o.name} <ChurchLiveBadge orgId={o.id} initial={lives} isLive={!!o.isLive} />
          </h1>
          {cities ? <p className="muted">{cities}</p> : null}
          <div className={styles.profileActions}>
            <ProfileFollow kind="organizations" id={o.id} detailPath={`catalog/organizations/${o.slug}`} followerCount={o.followerCount} />
            {items[0] ? (
              <PlayButton teaching={items[0]} queue={items.slice(1)} className="btn btn-primary" label={tr("listen")} size={18} />
            ) : null}
            {items[0] ? (
              <Link href={`/semer/${items[0].id}`} className="btn btn-soft">
                <Icon name="seed" size={18} /> {tr("sow")}
              </Link>
            ) : null}
            <Link href={`/priere?eglise=${o.slug}`} className="btn btn-soft">
              <Icon name="handHeart" size={18} /> {tr("askPrayer")}
            </Link>
            <LiveAlertButton orgId={o.id} orgName={o.name} />
          </div>
        </div>
      </header>

      <nav className={styles.tabs} aria-label={tr("sections")}>
        {hasLives ? <a href="#lives" className="chip">{tr("lives")}</a> : null}
        {items.length > 0 ? <a href="#messages" className="chip">{tr("messages")}</a> : null}
        {series.length > 0 ? <a href="#series" className="chip">{tr("series")}</a> : null}
        {shop && shop.total > 0 ? <a href="#boutique" className="chip">{tr("shop")}</a> : null}
        {o.preachers.length > 0 ? <a href="#pasteurs" className="chip">{tr("pastors")}</a> : null}
        <a href="#mur-de-priere" className="chip">{tr("prayerWall")}</a>
        <a href="#a-propos" className="chip">{tr("about")}</a>
      </nav>

      <ChurchLives orgId={o.id} initial={lives} />

      {items.length > 0 ? (
        <section id="messages" className="section" aria-labelledby="m-t">
          <h2 id="m-t" className="section-title" style={{ marginBottom: 14 }}>
            {tr("messages")}
          </h2>
          <Grid size={ratio === "wide" ? "wide" : "md"}>
            {items.map((t) => (
              <TeachingCard key={t.id} teaching={t} ratio={ratio} queue={items} />
            ))}
          </Grid>
        </section>
      ) : null}

      {series.length > 0 ? (
        <section id="series" className="section" aria-labelledby="s-t">
          <h2 id="s-t" className="section-title" style={{ marginBottom: 14 }}>
            {tr("seriesPodcasts")}
          </h2>
          <Grid size="md">
            {series.map((s) => (
              <SeriesTile key={s.id} series={s} subtitle={o.name} />
            ))}
          </Grid>
        </section>
      ) : null}

      {shop && shop.total > 0 ? (
        <section id="boutique" className="section" aria-labelledby="b-t">
          <h2 id="b-t" className="section-title" style={{ marginBottom: 14 }}>
            {tr("shop")}
          </h2>
          <ChurchShop slug={o.slug} initial={shop} />
        </section>
      ) : null}

      {o.preachers.length > 0 ? (
        <section id="pasteurs" className="section" aria-labelledby="p-t">
          <h2 id="p-t" className="section-title" style={{ marginBottom: 14 }}>
            {tr("pastors")}
          </h2>
          <Grid size="person">
            {o.preachers.map((p) => (
              <PreacherTile key={p.id} preacher={p} />
            ))}
          </Grid>
        </section>
      ) : null}

      <section id="mur-de-priere" className="section" aria-labelledby="mur-t">
        <h2 id="mur-t" className="section-title" style={{ marginBottom: 6 }}>
          {tr("prayerWall")}
        </h2>
        <PrayerWallFeed organizationId={o.id} limit={4} withMore={false} />
        <p style={{ marginTop: 12 }}>
          <Link href={`/mur-de-priere`} className="section-link">
            {tr("prayerWall")}
          </Link>
        </p>
      </section>

      <section id="a-propos" className="section" aria-labelledby="a-t">
        <h2 id="a-t" className="section-title" style={{ marginBottom: 10 }}>
          {tr("about")}
        </h2>
        {o.description ? <p className={styles.about}>{o.description}</p> : null}
        {o.branches.length > 0 ? (
          <p className="muted" style={{ marginTop: 10 }}>
            {tr("branches", {
              count: o.branches.length,
              list: o.branches.map((b) => `${b.name}${b.city && b.city !== b.name ? ` (${b.city})` : ""}`).join(", "),
            })}
          </p>
        ) : null}
        {channels.length > 0 ? (
          <div className={liveStyles.channels} aria-label={tr("channels")}>
            {channels.map((c) => (
              <a key={c.key} href={c.href!} target="_blank" rel="noopener noreferrer" className="btn btn-soft btn-sm">
                <Icon name={c.icon} size={18} /> {c.label}
              </a>
            ))}
          </div>
        ) : null}
      </section>
    </div>
  );
}
