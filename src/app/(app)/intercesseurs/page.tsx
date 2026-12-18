import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { EmptyState } from "@/components/EmptyState";
import { IntercessorCard } from "@/components/intercession/IntercessorCard";
import { Pager } from "@/components/Pager";
import styles from "@/components/prayer/Prayer.module.css";
import { getCountries, getIntercessors } from "@/lib/api-server";
import { pageCount, parsePage } from "@/lib/rows";

export const revalidate = 300;

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("IntercessorsPublic");
  return {
    title: t("title"),
    description: t("metaDescription"),
    alternates: { canonical: "/intercesseurs" },
    openGraph: { title: t("title"), description: t("metaDescription") },
  };
}

const PER_PAGE = 20;
type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";

/** Annuaire public des intercesseurs validés : recherche, pays, tri, pagination par lien. */
export default async function Intercesseurs({ searchParams }: Props) {
  const sp = await searchParams;
  const page = parsePage(sp.page);
  const q = one(sp.q).trim().slice(0, 80);
  const country = /^[a-z]{2}$/i.test(one(sp.country)) ? one(sp.country).toUpperCase() : "";
  const sort = one(sp.sort) === "recent" ? "recent" : "answered";
  const [data, countries, t] = await Promise.all([
    getIntercessors({ q, country, sort, page, limit: PER_PAGE }),
    getCountries(),
    getTranslations("IntercessorsPublic"),
  ]);
  const items = data?.items ?? [];
  const total = data?.total ?? 0;
  const base = `/intercesseurs${new URLSearchParams({ ...(q ? { q } : {}), ...(country ? { country } : {}), ...(sort === "recent" ? { sort } : {}) }).toString() ? `?${new URLSearchParams({ ...(q ? { q } : {}), ...(country ? { country } : {}), ...(sort === "recent" ? { sort } : {}) }).toString()}` : ""}`;
  return (
    <div className="page">
      <div className={`${styles.wrap} ${styles.wide}`}>
        <header className={styles.head}>
          <h1 className={styles.title}>{t("title")}</h1>
          <p className={styles.lead}>{t("lead")}</p>
        </header>
        <form action="/intercesseurs" method="get" className={styles.form} role="search">
          <div className={styles.field}>
            <label className={styles.label} htmlFor="int-q">
              {t("search")}
            </label>
            <input id="int-q" name="q" className="input" defaultValue={q} placeholder={t("searchPlaceholder")} maxLength={80} />
          </div>
          <div className={styles.actions}>
            <label className={styles.label} htmlFor="int-pays" style={{ alignSelf: "center" }}>
              {t("country")}
            </label>
            <select id="int-pays" name="country" className="input" defaultValue={country} style={{ width: "auto" }}>
              <option value="">{t("allCountries")}</option>
              {(countries ?? []).map((c) => (
                <option key={c.iso2} value={c.iso2}>
                  {c.name}
                </option>
              ))}
            </select>
            <label className={styles.label} htmlFor="int-tri" style={{ alignSelf: "center" }}>
              {t("sort")}
            </label>
            <select id="int-tri" name="sort" className="input" defaultValue={sort} style={{ width: "auto" }}>
              <option value="answered">{t("sortAnswered")}</option>
              <option value="recent">{t("sortRecent")}</option>
            </select>
            <button type="submit" className="btn btn-primary">
              {t("submit")}
            </button>
          </div>
        </form>
        {total > 0 ? <p className="muted">{t("count", { count: total })}</p> : null}
        {items.length > 0 ? (
          <ul className={styles.feed} style={{ padding: 0, margin: 0 }}>
            {items.map((i) => (
              <IntercessorCard key={i.id} i={i} />
            ))}
          </ul>
        ) : (
          <EmptyState icon="handHeart" title={data ? t("empty") : t("coming")}>
            <p className="muted">{data ? t("emptyText") : t("backSoon")}</p>
          </EmptyState>
        )}
        <Pager basePath={base} page={page} pages={pageCount(total, PER_PAGE)} />
      </div>
    </div>
  );
}
