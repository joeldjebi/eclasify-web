import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { TeachingRow } from "@/components/Cards";
import { EmptyState } from "@/components/EmptyState";
import { ParamSelect } from "@/components/ThemeSelect";
import styles from "@/components/Page.module.css";
import { getRankings, getThemes } from "@/lib/api-server";
import { formatCount } from "@/lib/format";
import type { RankingItem, RankingType } from "@/lib/types";

export const metadata: Metadata = {
  title: "Tendances",
  description: "Les prédications les plus écoutées, aimées et partagées de la semaine.",
  alternates: { canonical: "/tendances" },
};

const TYPES: { type: RankingType; label: string }[] = [
  { type: "trending", label: "Tendances" },
  { type: "most_liked", label: "Plus aimés" },
  { type: "most_shared", label: "Plus partagés" },
  { type: "rising", label: "En progression" },
];

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";

function metric(type: RankingType, r: RankingItem): string {
  const m = r.metrics;
  if (type === "most_liked") return `${formatCount(m.likes)} J'aime`;
  if (type === "most_shared") return `${formatCount(m.openedShares)} partages`;
  if (type === "rising") return `${formatCount(m.listeners)} auditeurs (+${formatCount(m.listeners - (m.previousListeners ?? 0))})`;
  return `${formatCount(m.listeners)} auditeurs`;
}

export default async function Tendances({ searchParams }: Props) {
  const sp = await searchParams;
  const type = (TYPES.find((t) => t.type === one(sp.type))?.type ?? "trending") as RankingType;
  const days = one(sp.days) === "30" ? 30 : 7;
  const themeSlug = /^[a-z0-9-]{1,60}$/.test(one(sp.theme)) ? one(sp.theme) : "";
  const kind = one(sp.kind) === "audio" || one(sp.kind) === "video" ? one(sp.kind) : "";

  const [data, themes] = await Promise.all([getRankings(type, days, 50, { theme: themeSlug || undefined }), getThemes()]);
  const items = (data?.items ?? []).filter((t) => t.mediaKind && (!kind || t.mediaKind === kind.toUpperCase()));
  const href = (patch: Record<string, string>) => {
    const q = new URLSearchParams({ type, days: String(days), ...(themeSlug ? { theme: themeSlug } : {}), ...(kind ? { kind } : {}), ...patch });
    for (const [k, v] of [...q.entries()]) if (!v) q.delete(k);
    return `/tendances?${q.toString()}`;
  };

  return (
    <div className="page">
      <h1 className={styles.pageTitle}>Tendances</h1>
      <nav className={`segmented ${styles.tabs}`} aria-label="Classements">
        {TYPES.map((t) => (
          <Link key={t.type} href={href({ type: t.type })} className="chip" aria-current={t.type === type ? "page" : undefined} scroll={false}>
            {t.label}
          </Link>
        ))}
      </nav>
      <div className={styles.filters}>
        <div className={`segmented ${styles.filterGroup}`} role="group" aria-label="Période">
          {[7, 30].map((d) => (
            <Link key={d} href={href({ days: String(d) })} className="chip" aria-current={d === days ? "page" : undefined} scroll={false}>
              {d} jours
            </Link>
          ))}
        </div>
        <div className={`segmented ${styles.filterGroup}`} role="group" aria-label="Type de média">
          {[
            ["", "Tout"],
            ["audio", "Audio"],
            ["video", "Vidéo"],
          ].map(([k, l]) => (
            <Link key={k} href={href({ kind: k })} className="chip" aria-current={k === kind ? "page" : undefined} scroll={false}>
              {l}
            </Link>
          ))}
        </div>
        <Suspense>
          <ParamSelect
            name="theme"
            label="Thème"
            value={themeSlug}
            options={[{ value: "", label: "Tous les thèmes" }, ...(themes ?? []).map((t) => ({ value: t.slug, label: t.name }))]}
          />
        </Suspense>
      </div>
      {items.length > 0 ? (
        <ol className={styles.list} style={{ listStyle: "none", padding: 0, margin: 0 }}>
          {items.map((t, i) => (
            <li key={t.id}>
              <TeachingRow teaching={t} index={i + 1} queue={items.slice(i + 1)} extra={<span className="faint" style={{ fontSize: 13, whiteSpace: "nowrap" }}>{metric(type, t)}</span>} />
            </li>
          ))}
        </ol>
      ) : (
        <EmptyState icon="flame" title="Le classement se prépare">
          <p>Pas encore assez d&apos;écoutes sur cette période. Essayez 30 jours ou un autre thème.</p>
        </EmptyState>
      )}
      {data?.formula ? <p className={styles.formula}>Calcul : {data.formula}</p> : null}
    </div>
  );
}
