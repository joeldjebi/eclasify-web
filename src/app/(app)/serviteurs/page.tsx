import type { Metadata } from "next";
import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { EmptyState } from "@/components/EmptyState";
import { Pager } from "@/components/Pager";
import styles from "@/components/prayer/Prayer.module.css";
import { ServantListCard } from "@/components/servants/ServantCard";
import { getServants, getServantTypes } from "@/lib/api-server";
import { pageCount, parsePage } from "@/lib/rows";
import { directoryHref, parseTypeSlug } from "@/lib/servants";

export const revalidate = 300;

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Servants.directory");
  return {
    title: t("title"),
    description: t("metaDescription"),
    alternates: { canonical: "/serviteurs" },
    openGraph: { title: t("title"), description: t("metaDescription") },
  };
}

const PER_PAGE = 20;
type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";

/** Annuaire public des serviteurs de Dieu validés : filtres par type, recherche, pagination par lien. */
export default async function Serviteurs({ searchParams }: Props) {
  const sp = await searchParams;
  const page = parsePage(sp.page);
  const q = one(sp.q).trim().slice(0, 80);
  const [types, t] = await Promise.all([getServantTypes({ nonEmpty: true }), getTranslations("Servants.directory")]);
  const typeList = types ?? [];
  // Un type inconnu dans l'adresse n'est pas transmis à l'API : on retombe sur « Tous »
  const asked = parseTypeSlug(one(sp.type));
  const type = typeList.some((x) => x.slug === asked) ? asked : "";
  const data = await getServants({ type, q, page, limit: PER_PAGE });
  const items = data?.items ?? [];
  const total = data?.total ?? 0;
  const base = directoryHref({ type, q });
  return (
    <div className="page">
      <div className={`${styles.wrap} ${styles.wide}`}>
        <header className={styles.head}>
          <h1 className={styles.title}>{t("title")}</h1>
          <p className={styles.lead}>{t("lead")}</p>
        </header>
        {typeList.length > 0 ? (
          <nav aria-label={t("filters")} style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
            <Link href={directoryHref({ q })} className="chip" aria-current={type === "" ? "page" : undefined}>
              {t("all")}
            </Link>
            {typeList.map((ty) => (
              <Link key={ty.id} href={directoryHref({ type: ty.slug, q })} className="chip" aria-current={type === ty.slug ? "page" : undefined}>
                {ty.namePlural}
              </Link>
            ))}
          </nav>
        ) : null}
        <form action="/serviteurs" method="get" className={styles.form} role="search">
          {type ? <input type="hidden" name="type" value={type} /> : null}
          <div className={styles.field}>
            <label className={styles.label} htmlFor="srv-q">
              {t("search")}
            </label>
            <input id="srv-q" name="q" className="input" defaultValue={q} placeholder={t("searchPlaceholder")} maxLength={80} />
          </div>
          <div className={styles.actions}>
            <button type="submit" className="btn btn-primary">
              {t("submit")}
            </button>
          </div>
        </form>
        {total > 0 ? <p className="muted">{t("count", { count: total })}</p> : null}
        {items.length > 0 ? (
          <ul className={styles.feed} style={{ padding: 0, margin: 0 }}>
            {items.map((s) => (
              <ServantListCard key={s.id} s={s} />
            ))}
          </ul>
        ) : (
          <EmptyState icon="user" title={data ? t("empty") : t("coming")}>
            <p className="muted">{data ? t("emptyText") : t("backSoon")}</p>
          </EmptyState>
        )}
        <Pager basePath={base} page={page} pages={pageCount(total, PER_PAGE)} />
      </div>
    </div>
  );
}
