import type { Metadata } from "next";
import Link from "next/link";
import { ChurchTile, PreacherTile, TeachingRow } from "@/components/Cards";
import { EmptyState } from "@/components/EmptyState";
import { RecentSearches } from "@/components/RecentSearches";
import { Grid } from "@/components/Shelf";
import styles from "@/components/Page.module.css";
import { getOrganizations, getPreachers, getTeachings } from "@/lib/api-server";

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  const q = String((await searchParams).q ?? "").trim();
  return { title: q ? `« ${q} »` : "Recherche", robots: { index: false, follow: true } };
}

const TABS = [
  ["tous", "Tous"],
  ["messages", "Messages"],
  ["eglises", "Églises"],
  ["pasteurs", "Prédicateurs"],
] as const;

export default async function Recherche({ searchParams }: Props) {
  const sp = await searchParams;
  const q = String(Array.isArray(sp.q) ? sp.q[0] : sp.q ?? "").trim().slice(0, 120);
  const tab = TABS.some(([k]) => k === sp.tab) ? String(sp.tab) : "tous";

  if (!q) {
    return (
      <div className="page">
        <h1 className={styles.pageTitle}>Recherche</h1>
        <p className="muted">Un titre, un pasteur, une église, un thème…</p>
        <RecentSearches />
        <div className="section">
          <Link href="/explorer" className="btn btn-soft">
            Parcourir les thèmes
          </Link>
        </div>
      </div>
    );
  }

  const [teachings, preachers, orgs] = await Promise.all([
    tab === "tous" || tab === "messages" ? getTeachings({ search: q, limit: tab === "tous" ? 10 : 50 }) : null,
    tab === "tous" || tab === "pasteurs" ? getPreachers({ search: q, limit: tab === "tous" ? 8 : 40 }) : null,
    tab === "tous" || tab === "eglises" ? getOrganizations({ search: q, limit: tab === "tous" ? 6 : 40 }) : null,
  ]);
  const t = (teachings?.items ?? []).filter((x) => x.mediaKind);
  const p = preachers?.items ?? [];
  const o = orgs?.items ?? [];
  const nothing = t.length === 0 && p.length === 0 && o.length === 0;
  const tabHref = (k: string) => `/recherche?q=${encodeURIComponent(q)}${k === "tous" ? "" : `&tab=${k}`}`;

  return (
    <div className="page">
      <RecentSearches current={q} />
      <h1 className={styles.pageTitle}>Résultats pour « {q} »</h1>
      <nav className={`segmented ${styles.tabs}`} aria-label="Type de résultats">
        {TABS.map(([k, l]) => (
          <Link key={k} href={tabHref(k)} className="chip" aria-current={k === tab ? "page" : undefined}>
            {l}
          </Link>
        ))}
      </nav>
      {nothing ? (
        <EmptyState icon="search" title="Aucun résultat pour le moment">
          <p>Essayez un autre mot, le nom d&apos;un pasteur ou d&apos;une église, ou parcourez les thèmes.</p>
          <Link href="/explorer" className="btn btn-primary">
            Explorer
          </Link>
        </EmptyState>
      ) : null}
      {t.length > 0 ? (
        <section className="section" aria-labelledby="r-m">
          <div className="section-head">
            <h2 id="r-m" className="section-title">
              Messages
            </h2>
            {tab === "tous" && (teachings?.total ?? 0) > t.length ? (
              <Link href={tabHref("messages")} className="section-link">
                Tout voir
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
            Prédicateurs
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
            Églises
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
