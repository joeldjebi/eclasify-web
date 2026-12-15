import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";
import { PreacherTile } from "@/components/Cards";
import { EmptyState } from "@/components/EmptyState";
import { Pager } from "@/components/Pager";
import { Grid } from "@/components/Shelf";
import styles from "@/components/Page.module.css";
import { getPreachers, visitSeed } from "@/lib/api-server";
import type { Locale } from "@/i18n/config";
import { formatCount } from "@/lib/format";
import { pageCount, parsePage } from "@/lib/rows";

export const revalidate = 300;

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("PastorsPage");
  return { title: t("title"), description: t("metaDescription"), alternates: { canonical: "/pasteurs" } };
}

const PER_PAGE = 48;

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export default async function Pasteurs({ searchParams }: Props) {
  const page = parsePage((await searchParams).page);
  // Ordre aléatoire de la visite : les pages suivantes continuent le même mélange
  const data = await getPreachers({ page, limit: PER_PAGE, seed: await visitSeed() });
  const items = data?.items ?? [];
  const total = data?.total ?? 0;
  const [t, tc, locale] = await Promise.all([getTranslations("PastorsPage"), getTranslations("Common"), getLocale() as Promise<Locale>]);
  return (
    <div className="page">
      <h1 className={styles.pageTitle}>{t("title")}</h1>
      {total > 0 ? <p className="muted">{tc("preachers", { count: total, n: formatCount(total, locale) })}</p> : null}
      <div className="section">
        {items.length > 0 ? (
          <Grid size="person">
            {items.map((p) => (
              <PreacherTile key={p.id} preacher={p} />
            ))}
          </Grid>
        ) : (
          <EmptyState icon="user" title={data ? t("emptyPage") : t("coming")}>
            <p>{t("backSoon")}</p>
          </EmptyState>
        )}
        <Pager basePath="/pasteurs" page={page} pages={pageCount(total, PER_PAGE)} />
      </div>
    </div>
  );
}
