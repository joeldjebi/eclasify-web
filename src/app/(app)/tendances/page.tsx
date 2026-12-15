import type { Metadata } from "next";
import Link from "next/link";
import { getLocale, getTranslations } from "next-intl/server";
import { Suspense } from "react";
import { TeachingRow } from "@/components/Cards";
import { EmptyState } from "@/components/EmptyState";
import { ParamSelect } from "@/components/ThemeSelect";
import styles from "@/components/Page.module.css";
import { getRankings, getThemes } from "@/lib/api-server";
import type { Locale } from "@/i18n/config";
import { formatCount } from "@/lib/format";
import type { RankingItem, RankingType } from "@/lib/types";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Trending");
  return { title: t("title"), description: t("metaDescription"), alternates: { canonical: "/tendances" } };
}

const TYPES = ["trending", "most_liked", "most_shared", "rising"] as const satisfies readonly RankingType[];

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";

type Tr = Awaited<ReturnType<typeof getTranslations<"Trending">>>;

function metric(type: RankingType, r: RankingItem, t: Tr, locale: Locale): string {
  const m = r.metrics;
  const n = (v: number) => ({ count: v, n: formatCount(v, locale) });
  if (type === "most_liked") return t("metric.likes", n(m.likes));
  if (type === "most_shared") return t("metric.shares", n(m.openedShares));
  if (type === "rising") return t("metric.rising", { ...n(m.listeners), delta: formatCount(m.listeners - (m.previousListeners ?? 0), locale) });
  return t("metric.listeners", n(m.listeners));
}

export default async function Tendances({ searchParams }: Props) {
  const sp = await searchParams;
  const type: RankingType = TYPES.find((x) => x === one(sp.type)) ?? "trending";
  const [t, locale] = await Promise.all([getTranslations("Trending"), getLocale() as Promise<Locale>]);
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
      <h1 className={styles.pageTitle}>{t("title")}</h1>
      <nav className={`segmented ${styles.tabs}`} aria-label={t("rankingsLabel")}>
        {TYPES.map((x) => (
          <Link key={x} href={href({ type: x })} className="chip" aria-current={x === type ? "page" : undefined} scroll={false}>
            {t(`types.${x}`)}
          </Link>
        ))}
      </nav>
      <div className={styles.filters}>
        <div className={`segmented ${styles.filterGroup}`} role="group" aria-label={t("period")}>
          {[7, 30].map((d) => (
            <Link key={d} href={href({ days: String(d) })} className="chip" aria-current={d === days ? "page" : undefined} scroll={false}>
              {t("days", { days: d })}
            </Link>
          ))}
        </div>
        <div className={`segmented ${styles.filterGroup}`} role="group" aria-label={t("mediaType")}>
          {[
            ["", t("all")],
            ["audio", t("audio")],
            ["video", t("video")],
          ].map(([k, l]) => (
            <Link key={k} href={href({ kind: k })} className="chip" aria-current={k === kind ? "page" : undefined} scroll={false}>
              {l}
            </Link>
          ))}
        </div>
        <Suspense>
          <ParamSelect
            name="theme"
            label={t("theme")}
            value={themeSlug}
            options={[{ value: "", label: t("allThemes") }, ...(themes ?? []).map((x) => ({ value: x.slug, label: x.name }))]}
          />
        </Suspense>
      </div>
      {items.length > 0 ? (
        <ol className={styles.list} style={{ listStyle: "none", padding: 0, margin: 0 }}>
          {items.map((x, i) => (
            <li key={x.id}>
              <TeachingRow teaching={x} index={i + 1} queue={items.slice(i + 1)} extra={<span className="faint" style={{ fontSize: 13, whiteSpace: "nowrap" }}>{metric(type, x, t, locale)}</span>} />
            </li>
          ))}
        </ol>
      ) : (
        <EmptyState icon="flame" title={t("empty.title")}>
          <p>{t("empty.text")}</p>
        </EmptyState>
      )}
      {data?.formula ? <p className={styles.formula}>{t("formula", { formula: data.formula })}</p> : null}
    </div>
  );
}
