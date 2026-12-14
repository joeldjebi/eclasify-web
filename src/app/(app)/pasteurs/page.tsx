import type { Metadata } from "next";
import { PreacherTile } from "@/components/Cards";
import { EmptyState } from "@/components/EmptyState";
import { Pager } from "@/components/Pager";
import { Grid } from "@/components/Shelf";
import styles from "@/components/Page.module.css";
import { getPreachers } from "@/lib/api-server";
import { plural } from "@/lib/format";
import { pageCount, parsePage } from "@/lib/rows";

export const revalidate = 300;

export const metadata: Metadata = {
  title: "Pasteurs",
  description: "Les pasteurs et prédicateurs des églises vérifiées sur Eclesify.",
  alternates: { canonical: "/pasteurs" },
};

const PER_PAGE = 48;

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export default async function Pasteurs({ searchParams }: Props) {
  const page = parsePage((await searchParams).page);
  const data = await getPreachers({ page, limit: PER_PAGE });
  const items = data?.items ?? [];
  const total = data?.total ?? 0;
  return (
    <div className="page">
      <h1 className={styles.pageTitle}>Pasteurs</h1>
      {total > 0 ? <p className="muted">{plural(total, "pasteur", "pasteurs")}</p> : null}
      <div className="section">
        {items.length > 0 ? (
          <Grid size="person">
            {items.map((p) => (
              <PreacherTile key={p.id} preacher={p} />
            ))}
          </Grid>
        ) : (
          <EmptyState icon="user" title={data ? "Aucun pasteur sur cette page" : "Les pasteurs arrivent"}>
            <p>Revenez dans un instant.</p>
          </EmptyState>
        )}
        <Pager basePath="/pasteurs" page={page} pages={pageCount(total, PER_PAGE)} />
      </div>
    </div>
  );
}
