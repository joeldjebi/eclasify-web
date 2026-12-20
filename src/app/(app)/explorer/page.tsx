import type { Metadata } from "next";
import Link from "next/link";
import { getLocale, getTranslations } from "next-intl/server";
import { ChurchTile, PreacherTile } from "@/components/Cards";
import { coverGradient } from "@/components/Cover";
import { Icon, type IconName } from "@/components/Icon";
import { TitleLink } from "@/components/SeeAll";
import { ServantListCard } from "@/components/servants/ServantCard";
import { Grid } from "@/components/Shelf";
import styles from "@/components/Page.module.css";
import { getOrganizations, getPreachers, getServants, getThemes, visitSeed } from "@/lib/api-server";
import type { Locale } from "@/i18n/config";
import { formatCount } from "@/lib/format";
import { subSeed } from "@/lib/visit-seed";
import { FORMATS, THEME_ICONS } from "@/lib/themes";

export const revalidate = 300;
export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Explorer");
  return { title: t("title"), description: t("metaDescription"), alternates: { canonical: "/explorer" } };
}

const RANKINGS: { type: "trending" | "most_liked" | "most_shared" | "rising"; icon: IconName }[] = [
  { type: "trending", icon: "flame" },
  { type: "most_liked", icon: "heart" },
  { type: "most_shared", icon: "share" },
  { type: "rising", icon: "trendUp" },
];

export default async function Explorer() {
  // Pasteurs et églises : ordre aléatoire de la visite (nouveau à chaque ouverture, stable pendant celle-ci)
  const seed = await visitSeed();
  const [themes, preachers, orgs, servants] = await Promise.all([
    getThemes({ nonEmpty: true }),
    getPreachers({ limit: 48, seed: subSeed(seed, "pasteurs") }),
    getOrganizations({ limit: 60, seed: subSeed(seed, "eglises") }),
    getServants({ limit: 6 }),
  ]);
  const [t, tc, tf, locale] = await Promise.all([getTranslations("Explorer"), getTranslations("Common"), getTranslations("Formats"), getLocale() as Promise<Locale>]);
  return (
    <div className="page">
      <h1 className={styles.pageTitle}>{t("title")}</h1>
      <p className="muted">{t("intro")}</p>

      {/* Seulement les thèmes qui ont au moins un message (filtre de l'API, repris dans getThemes) */}
      {themes && themes.length > 0 ? (
        <section className="section" aria-labelledby="themes">
          <h2 id="themes" className="section-title" style={{ marginBottom: 14 }}>
            {t("themes")}
          </h2>
          <div className={styles.themeGrid}>
            {themes.map((th) => (
              <Link key={th.id} href={`/theme/${th.slug}`} className={styles.themeTile} data-tinted="" style={{ background: coverGradient(th.name) }}>
                <span className={styles.themeIcon}>
                  <Icon name={THEME_ICONS[th.iconKey ?? ""] ?? "sparkles"} />
                </span>
                <span>
                  <span className={styles.themeName}>{th.name}</span>
                  <br />
                  <span className="faint" style={{ fontSize: 13 }}>
                    {th.teachingCount > 0 ? tc("messages", { count: th.teachingCount, n: formatCount(th.teachingCount, locale) }) : tc("soon")}
                  </span>
                </span>
              </Link>
            ))}
          </div>
        </section>
      ) : null}

      <section className="section" aria-labelledby="formats">
        <h2 id="formats" className="section-title" style={{ marginBottom: 14 }}>
          {t("formats")}
        </h2>
        <div className={styles.themeGrid}>
          {FORMATS.map((f) => (
            <Link key={f.slug} href={`/format/${f.slug}`} className={styles.themeTile}>
              <span className={styles.themeIcon}>
                <Icon name={f.icon} />
              </span>
              <span>
                <span className={styles.themeName}>{tf(`${f.slug}.label`)}</span>
                <br />
                <span className="faint" style={{ fontSize: 13 }}>
                  {tf(`${f.slug}.text`)}
                </span>
              </span>
            </Link>
          ))}
        </div>
      </section>

      {/* Classements de popularité : retirés de l'accueil (qui met l'impact en avant), toujours ici */}
      <section id="classements" className="section" aria-labelledby="classements-t">
        <h2 id="classements-t" className="section-title" style={{ marginBottom: 14 }}>
          <TitleLink href="/tendances">{t("rankings")}</TitleLink>
        </h2>
        <div className={styles.themeGrid}>
          {RANKINGS.map((r) => (
            <Link key={r.type} href={`/tendances?type=${r.type}`} className={styles.themeTile}>
              <span className={styles.themeIcon}>
                <Icon name={r.icon} />
              </span>
              <span>
                <span className={styles.themeName}>{t(`ranking.${r.type}.label`)}</span>
                <br />
                <span className="faint" style={{ fontSize: 13 }}>
                  {t(`ranking.${r.type}.text`)}
                </span>
              </span>
            </Link>
          ))}
        </div>
      </section>

      {servants && servants.items.length > 0 ? (
        <section id="serviteurs" className="section" aria-labelledby="serviteurs-t">
          <h2 id="serviteurs-t" className="section-title" style={{ marginBottom: 14 }}>
            <TitleLink href="/serviteurs">{t("servants")}</TitleLink>
          </h2>
          <ul style={{ padding: 0, margin: 0, display: "grid", gap: 12, gridTemplateColumns: "repeat(auto-fill, minmax(300px, 1fr))" }}>
            {servants.items.map((sv) => (
              <ServantListCard key={sv.id} s={sv} />
            ))}
          </ul>
        </section>
      ) : null}

      {preachers && preachers.items.length > 0 ? (
        <section id="pasteurs" className="section" aria-labelledby="pasteurs-t">
          <h2 id="pasteurs-t" className="section-title" style={{ marginBottom: 14 }}>
            <TitleLink href="/pasteurs">{t("pastors")}</TitleLink>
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
            {t("churches")}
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
