import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { SeriesTile, TeachingCard, ratioFor } from "@/components/Cards";
import { EmptyState } from "@/components/EmptyState";
import { Grid } from "@/components/Shelf";
import styles from "@/components/Page.module.css";
import { getTeachings } from "@/lib/api-server";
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
  return f ? { title: f.label, alternates: { canonical: `/format/${f.slug}` } } : { title: "Formats" };
}

export default async function FormatPage({ params }: Props) {
  const { kind } = await params;
  const f = FORMATS.find((x) => x.slug === kind);
  if (!f) notFound();
  const data = await getTeachings({ limit: 100 });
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
      <p className={styles.profileKicker}>Format</p>
      <h1 className={styles.pageTitle}>{f.label}</h1>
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
          <EmptyState icon={f.icon} title="Bientôt ici">
            <p>Les églises publient régulièrement : revenez dans quelques jours.</p>
          </EmptyState>
        )}
      </div>
    </div>
  );
}
