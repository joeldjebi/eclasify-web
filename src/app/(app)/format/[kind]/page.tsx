import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { SeriesTile, TeachingCard, ratioFor } from "@/components/Cards";
import { EmptyState } from "@/components/EmptyState";
import { Grid } from "@/components/Shelf";
import styles from "@/components/Page.module.css";
import { getTeachings, visitSeed } from "@/lib/api-server";
import { FORMATS } from "@/lib/themes";
import type { SeriesCard, Teaching } from "@/lib/types";

type Props = { params: Promise<{ kind: string }> };
export const revalidate = 300;

export function generateStaticParams() {
  return FORMATS.map((f) => ({ kind: f.slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { kind } = await params;
  const f = FORMATS.find((x) => x.slug === kind);
  const t = await getTranslations("Formats");
  return f ? { title: t(`${f.slug}.label`), alternates: { canonical: `/format/${f.slug}` } } : { title: t("title") };
}

export default async function FormatPage({ params }: Props) {
  const { kind } = await params;
  const f = FORMATS.find((x) => x.slug === kind);
  if (!f) notFound();
  const [t, te] = await Promise.all([getTranslations("Formats"), getTranslations("EmptyState")]);
  const data = await getTeachings({ limit: 100, seed: await visitSeed() });
  const all = (data?.items ?? []).filter((t) => t.mediaKind);
  const pick: Record<string, (t: Teaching) => boolean> = {
    audio: (t) => t.mediaKind === "AUDIO",
    video: (t) => t.mediaKind === "VIDEO",
    courts: (t) => (t.durationSec ?? 0) > 0 && (t.durationSec ?? 0) < 600,
    series: (t) => !!t.series,
  };
  const items = all.filter(pick[kind]);
  const series = new Map<string, { s: SeriesCard; cover?: string | null; sub: string }>();
  if (kind === "series") for (const t of items) if (t.series && !series.has(t.series.id)) series.set(t.series.id, { s: t.series, cover: t.coverUrl, sub: t.branch.organization.name });
  const ratio = ratioFor(items);
  return (
    <div className="page">
      <p className={styles.profileKicker}>{t("kicker")}</p>
      <h1 className={styles.pageTitle}>{t(`${f.slug}.label`)}</h1>
      <div className="section">
        {kind === "series" && series.size > 0 ? (
          <Grid size="md">
            {[...series.values()].map(({ s, cover, sub }) => (
              <SeriesTile key={s.id} series={s} cover={cover} subtitle={sub} />
            ))}
          </Grid>
        ) : items.length > 0 ? (
          <Grid size={ratio === "wide" ? "wide" : "md"}>
            {items.map((t) => (
              <TeachingCard key={t.id} teaching={t} ratio={ratio} queue={items} />
            ))}
          </Grid>
        ) : (
          <EmptyState icon={f.icon} title={te("soonTitle")}>
            <p>{te("soonText")}</p>
          </EmptyState>
        )}
      </div>
    </div>
  );
}
