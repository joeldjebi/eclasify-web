import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { TeachingCard, ratioFor } from "@/components/Cards";
import { EmptyState } from "@/components/EmptyState";
import { Grid } from "@/components/Shelf";
import styles from "@/components/Page.module.css";
import { getTeachings, getThemes } from "@/lib/api-server";

type Props = { params: Promise<{ slug: string }> };
export const revalidate = 300;

async function load(slug: string) {
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) return null;
  const themes = await getThemes();
  return themes?.find((t) => t.slug === slug) ?? null;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const theme = await load((await params).slug);
  if (!theme) return { title: "Thème" };
  return {
    title: `${theme.name} : prédications`,
    description: `Prédications sur le thème « ${theme.name} » à écouter sur Eclesify.`,
    alternates: { canonical: `/theme/${theme.slug}` },
  };
}

export default async function ThemePage({ params }: Props) {
  const { slug } = await params;
  const theme = await load(slug);
  if (!theme) notFound();
  const data = await getTeachings({ theme: slug, limit: 60 });
  const items = (data?.items ?? []).filter((t) => t.mediaKind);
  const ratio = ratioFor(items);
  return (
    <div className="page">
      <p className={styles.profileKicker}>Thème</p>
      <h1 className={styles.pageTitle}>{theme.name}</h1>
      {items.length > 0 ? (
        <div className="section">
          <Grid size={ratio === "wide" ? "wide" : "md"}>
            {items.map((t) => (
              <TeachingCard key={t.id} teaching={t} ratio={ratio} queue={items} />
            ))}
          </Grid>
        </div>
      ) : (
        <EmptyState icon="layers" title="Pas encore de message">
          <p>Aucun message n&apos;est encore classé dans ce thème. Revenez bientôt !</p>
        </EmptyState>
      )}
    </div>
  );
}
