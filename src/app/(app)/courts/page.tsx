import type { Metadata } from "next";
import { EmptyState } from "@/components/EmptyState";
import { VideoCard } from "@/components/feed/VideoCard";
import feed from "@/components/feed/Feed.module.css";
import { Pager } from "@/components/Pager";
import styles from "@/components/Page.module.css";
import { getShortTeachings } from "@/lib/api-server";
import { plural } from "@/lib/format";
import { pageCount, parsePage } from "@/lib/rows";

export const revalidate = 120;

export const metadata: Metadata = {
  title: "Courts messages",
  description: "Une parole en moins de 10 minutes : les prédications courtes, en audio et en vidéo.",
  alternates: { canonical: "/courts" },
};

const PER_PAGE = 24;

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export default async function Courts({ searchParams }: Props) {
  const page = parsePage((await searchParams).page);
  const data = await getShortTeachings();
  const all = data?.items ?? [];
  const pages = pageCount(all.length, PER_PAGE);
  const current = Math.min(page, pages);
  const items = all.slice((current - 1) * PER_PAGE, current * PER_PAGE);
  const now = new Date();
  return (
    <div className="page">
      <h1 className={styles.pageTitle}>Courts messages</h1>
      <p className="muted">
        Une parole en moins de 10 minutes{all.length > 0 ? ` · ${plural(all.length, "message", "messages")}` : ""}
      </p>
      <div className="section">
        {items.length > 0 ? (
          <div className={feed.grid}>
            {items.map((t, i) => (
              <VideoCard key={t.id} teaching={t} priority={current === 1 && i < 4} now={now} />
            ))}
          </div>
        ) : (
          <EmptyState icon="bolt" title="Bientôt ici">
            <p>Les églises publient régulièrement : revenez dans quelques jours.</p>
          </EmptyState>
        )}
        <Pager basePath="/courts" page={current} pages={pages} />
      </div>
    </div>
  );
}
