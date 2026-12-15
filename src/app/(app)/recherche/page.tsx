import type { Metadata } from "next";
import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";
import { ContentLanguageFilter } from "@/components/ContentLanguageFilter";
import { ChurchTile, PreacherTile, TeachingRow } from "@/components/Cards";
import { EmptyState } from "@/components/EmptyState";
import { RecentSearches } from "@/components/RecentSearches";
import { Grid } from "@/components/Shelf";
import styles from "@/components/Page.module.css";
import { getOrganizations, getPreachers, getTeachings } from "@/lib/api-server";
import { CONTENT_LANGUAGE_PARAM, parseContentLanguage } from "@/lib/content-language";

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  const q = String((await searchParams).q ?? "").trim();
  const t = await getTranslations("Search");
  return { title: q ? t("metaQuery", { q }) : t("title"), robots: { index: false, follow: true } };
}

/** Onglets : clé d'adresse (inchangée) → clé de message. */
const TABS = [
  ["tous", "all"],
  ["messages", "messages"],
  ["eglises", "churches"],
  ["pasteurs", "preachers"],
] as const;

export default async function Recherche({ searchParams }: Props) {
  const sp = await searchParams;
  const q = String(Array.isArray(sp.q) ? sp.q[0] : sp.q ?? "").trim().slice(0, 120);
  const tab = TABS.some(([k]) => k === sp.tab) ? String(sp.tab) : "tous";
  const language = parseContentLanguage(sp[CONTENT_LANGUAGE_PARAM]);
  const [tr, tc] = await Promise.all([getTranslations("Search"), getTranslations("Common")]);

  if (!q) {
    return (
      <div className="page">
        <h1 className={styles.pageTitle}>{tr("title")}</h1>
        <p className="muted">{tr("hint")}</p>
        <RecentSearches />
        <div className="section">
          <Link href="/explorer" className="btn btn-soft">
            {tr("browse")}
          </Link>
        </div>
      </div>
    );
  }

  const [teachings, preachers, orgs] = await Promise.all([
    tab === "tous" || tab === "messages" ? getTeachings({ search: q, limit: tab === "tous" ? 10 : 50, language }) : null,
    tab === "tous" || tab === "pasteurs" ? getPreachers({ search: q, limit: tab === "tous" ? 8 : 40 }) : null,
    tab === "tous" || tab === "eglises" ? getOrganizations({ search: q, limit: tab === "tous" ? 6 : 40 }) : null,
  ]);
  const t = (teachings?.items ?? []).filter((x) => x.mediaKind);
  const p = preachers?.items ?? [];
  const o = orgs?.items ?? [];
  const nothing = t.length === 0 && p.length === 0 && o.length === 0;
  const tabHref = (k: string) => `/recherche?q=${encodeURIComponent(q)}${k === "tous" ? "" : `&tab=${k}`}${language ? `&${CONTENT_LANGUAGE_PARAM}=${language}` : ""}`;

  return (
    <div className="page">
      <RecentSearches current={q} />
      <h1 className={styles.pageTitle}>{tr("results", { q })}</h1>
      <nav className={`segmented ${styles.tabs}`} aria-label={tr("resultsType")}>
        {TABS.map(([k, l]) => (
          <Link key={k} href={tabHref(k)} className="chip" aria-current={k === tab ? "page" : undefined}>
            {tr(`tabs.${l}`)}
          </Link>
        ))}
      </nav>
      {tab === "tous" || tab === "messages" ? (
        <div className={styles.filters}>
          <Suspense>
            <ContentLanguageFilter />
          </Suspense>
        </div>
      ) : null}
      {nothing ? (
        <EmptyState icon="search" title={tr("empty.title")}>
          <p>{tr("empty.text")}</p>
          <Link href="/explorer" className="btn btn-primary">
            {tr("explore")}
          </Link>
        </EmptyState>
      ) : null}
      {t.length > 0 ? (
        <section className="section" aria-labelledby="r-m">
          <div className="section-head">
            <h2 id="r-m" className="section-title">
              {tr("tabs.messages")}
            </h2>
            {tab === "tous" && (teachings?.total ?? 0) > t.length ? (
              <Link href={tabHref("messages")} className="section-link">
                {tc("seeAll")}
              </Link>
            ) : null}
          </div>
          <div className={styles.list}>
            {t.map((x, i) => (
              <TeachingRow key={x.id} teaching={x} queue={t.slice(i + 1)} />
            ))}
          </div>
        </section>
      ) : null}
      {p.length > 0 ? (
        <section className="section" aria-labelledby="r-p">
          <h2 id="r-p" className="section-title" style={{ marginBottom: 12 }}>
            {tr("tabs.preachers")}
          </h2>
          <Grid size="person">
            {p.map((x) => (
              <PreacherTile key={x.id} preacher={x} />
            ))}
          </Grid>
        </section>
      ) : null}
      {o.length > 0 ? (
        <section className="section" aria-labelledby="r-o">
          <h2 id="r-o" className="section-title" style={{ marginBottom: 12 }}>
            {tr("tabs.churches")}
          </h2>
          <Grid size="church">
            {o.map((x) => (
              <ChurchTile key={x.id} org={x} />
            ))}
          </Grid>
        </section>
      ) : null}
    </div>
  );
}
