import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";
import { TeachingCard, ratioFor } from "@/components/Cards";
import { ContentLanguageFilter } from "@/components/ContentLanguageFilter";
import { EmptyState } from "@/components/EmptyState";
import { Grid } from "@/components/Shelf";
import styles from "@/components/Page.module.css";
import { getTeachings, getThemes, visitSeed } from "@/lib/api-server";
import { CONTENT_LANGUAGE_PARAM, parseContentLanguage } from "@/lib/content-language";

type Props = { params: Promise<{ slug: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> };
export const revalidate = 300;

async function load(slug: string) {
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) return null;
  const themes = await getThemes();
  return themes?.find((t) => t.slug === slug) ?? null;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const theme = await load((await params).slug);
  const t = await getTranslations("ThemePage");
  if (!theme) return { title: t("kicker") };
  return {
    title: t("metaTitle", { name: theme.name }),
    description: t("metaDescription", { name: theme.name }),
    alternates: { canonical: `/theme/${theme.slug}` },
  };
}

export default async function ThemePage({ params, searchParams }: Props) {
  const { slug } = await params;
  const language = parseContentLanguage((await searchParams)[CONTENT_LANGUAGE_PARAM]);
  const theme = await load(slug);
  if (!theme) notFound();
  const [data, t] = await Promise.all([getTeachings({ theme: slug, limit: 60, language, seed: await visitSeed() }), getTranslations("ThemePage")]);
  const items = (data?.items ?? []).filter((t) => t.mediaKind);
  const ratio = ratioFor(items);
  return (
    <div className="page">
      <p className={styles.profileKicker}>{t("kicker")}</p>
      <h1 className={styles.pageTitle}>{theme.name}</h1>
      <div className={styles.filters}>
        <Suspense>
          <ContentLanguageFilter />
        </Suspense>
      </div>
      {items.length > 0 ? (
        <div className="section">
          <Grid size={ratio === "wide" ? "wide" : "md"}>
            {items.map((x) => (
              <TeachingCard key={x.id} teaching={x} ratio={ratio} queue={items} />
            ))}
          </Grid>
        </div>
      ) : (
        <EmptyState icon="layers" title={t("empty.title")}>
          <p>{language ? t("empty.language") : t("empty.text")}</p>
        </EmptyState>
      )}
    </div>
  );
}
