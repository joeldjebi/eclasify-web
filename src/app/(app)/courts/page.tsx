import type { Metadata } from "next";
import { getLocale, getTranslations } from "next-intl/server";
import { EmptyState } from "@/components/EmptyState";
import { VideoCard } from "@/components/feed/VideoCard";
import feed from "@/components/feed/Feed.module.css";
import { Pager } from "@/components/Pager";
import styles from "@/components/Page.module.css";
import { getShortTeachings, visitSeed } from "@/lib/api-server";
import type { Locale } from "@/i18n/config";
import { formatCount } from "@/lib/format";
import { pageCount, parsePage } from "@/lib/rows";

export const revalidate = 120;

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Shorts");
  return { title: t("title"), description: t("metaDescription"), alternates: { canonical: "/courts" } };
}

const PER_PAGE = 24;

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export default async function Courts({ searchParams }: Props) {
  const page = parsePage((await searchParams).page);
  const data = await getShortTeachings(await visitSeed());
  const all = data?.items ?? [];
  const pages = pageCount(all.length, PER_PAGE);
  const current = Math.min(page, pages);
  const items = all.slice((current - 1) * PER_PAGE, current * PER_PAGE);
  const now = new Date();
  const [t, tc, te, locale] = await Promise.all([getTranslations("Shorts"), getTranslations("Common"), getTranslations("EmptyState"), getLocale() as Promise<Locale>]);
  return (
    <div className="page">
      <h1 className={styles.pageTitle}>{t("title")}</h1>
      <p className="muted">
        {t("sub")}
        {all.length > 0 ? ` · ${tc("messages", { count: all.length, n: formatCount(all.length, locale) })}` : ""}
      </p>
      <div className="section">
        {items.length > 0 ? (
          <div className={feed.grid}>
            {items.map((t, i) => (
              <VideoCard key={t.id} teaching={t} priority={current === 1 && i < 4} now={now} />
            ))}
          </div>
        ) : (
          <EmptyState icon="bolt" title={te("soonTitle")}>
            <p>{te("soonText")}</p>
          </EmptyState>
        )}
        <Pager basePath="/courts" page={current} pages={pages} />
      </div>
    </div>
  );
}
