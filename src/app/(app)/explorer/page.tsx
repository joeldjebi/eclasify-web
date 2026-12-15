import type { Metadata } from "next";
import Link from "next/link";
import { ChurchTile, PreacherTile } from "@/components/Cards";
import { coverGradient } from "@/components/Cover";
import { Icon } from "@/components/Icon";
import { TitleLink } from "@/components/SeeAll";
import { Grid } from "@/components/Shelf";
import styles from "@/components/Page.module.css";
import { getOrganizations, getPreachers, getThemes } from "@/lib/api-server";
import { plural } from "@/lib/format";
import { FORMATS, THEME_ICONS } from "@/lib/themes";

export const revalidate = 300;
export const metadata: Metadata = {
  title: "Explorer",
  description: "Thèmes, formats, pasteurs et églises vérifiées : trouvez le message qu'il vous faut.",
  alternates: { canonical: "/explorer" },
};

export default async function Explorer() {
  const [themes, preachers, orgs] = await Promise.all([getThemes(), getPreachers({ limit: 48 }), getOrganizations({ limit: 60 })]);
  return (
    <div className="page">
      <h1 className={styles.pageTitle}>Explorer</h1>
      <p className="muted">Trouvez un message selon ce que vous vivez, un format, un pasteur ou une église.</p>

      {themes && themes.length > 0 ? (
        <section className="section" aria-labelledby="themes">
          <h2 id="themes" className="section-title" style={{ marginBottom: 14 }}>
            Thèmes
          </h2>
          <div className={styles.themeGrid}>
            {themes.map((t) => (
              <Link key={t.id} href={`/theme/${t.slug}`} className={styles.themeTile} data-tinted="" style={{ background: coverGradient(t.name) }}>
                <span className={styles.themeIcon}>
                  <Icon name={THEME_ICONS[t.iconKey ?? ""] ?? "sparkles"} />
                </span>
                <span>
                  <span className={styles.themeName}>{t.name}</span>
                  <br />
                  <span className="faint" style={{ fontSize: 13 }}>
                    {t.teachingCount > 0 ? plural(t.teachingCount, "message", "messages") : "Bientôt"}
                  </span>
                </span>
              </Link>
            ))}
          </div>
        </section>
      ) : null}

      <section className="section" aria-labelledby="formats">
        <h2 id="formats" className="section-title" style={{ marginBottom: 14 }}>
          Formats
        </h2>
        <div className={styles.themeGrid}>
          {FORMATS.map((f) => (
            <Link key={f.slug} href={`/format/${f.slug}`} className={styles.themeTile}>
              <span className={styles.themeIcon}>
                <Icon name={f.icon} />
              </span>
              <span>
                <span className={styles.themeName}>{f.label}</span>
                <br />
                <span className="faint" style={{ fontSize: 13 }}>
                  {f.text}
                </span>
              </span>
            </Link>
          ))}
        </div>
      </section>

      {preachers && preachers.items.length > 0 ? (
        <section id="pasteurs" className="section" aria-labelledby="pasteurs-t">
          <h2 id="pasteurs-t" className="section-title" style={{ marginBottom: 14 }}>
            <TitleLink href="/pasteurs">Pasteurs</TitleLink>
          </h2>
          <Grid size="person">
            {preachers.items.map((p) => (
              <PreacherTile key={p.id} preacher={p} />
            ))}
          </Grid>
        </section>
      ) : null}

      {orgs && orgs.items.length > 0 ? (
        <section id="eglises" className="section" aria-labelledby="eglises-t">
          <h2 id="eglises-t" className="section-title" style={{ marginBottom: 14 }}>
            Églises vérifiées
          </h2>
          <Grid size="church">
            {orgs.items.map((o) => (
              <ChurchTile key={o.id} org={o} />
            ))}
          </Grid>
        </section>
      ) : null}
    </div>
  );
}
