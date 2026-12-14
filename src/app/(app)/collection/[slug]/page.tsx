import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { VideoCard } from "@/components/feed/VideoCard";
import feed from "@/components/feed/Feed.module.css";
import styles from "@/components/Page.module.css";
import { getFeatured } from "@/lib/api-server";
import { plural, truncate } from "@/lib/format";

export const revalidate = 120;

type Props = { params: Promise<{ slug: string }> };

const valid = (slug: string) => /^[a-z0-9-]{1,120}$/i.test(slug);

/** Collection mise en avant (GET /catalog/featured : pas de route dédiée par collection). */
async function load(slug: string) {
  if (!valid(slug)) return null;
  const featured = await getFeatured();
  return featured?.collections.find((c) => c.slug === slug) ?? null;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const c = await load((await params).slug);
  if (!c) return { title: "Collection introuvable", robots: { index: false } };
  return {
    title: c.title,
    description: truncate(c.description || `La sélection « ${c.title} » sur Eclesify.`, 180),
    alternates: { canonical: `/collection/${c.slug}` },
  };
}

export default async function CollectionPage({ params }: Props) {
  const c = await load((await params).slug);
  if (!c) notFound();
  const items = c.items.filter((t) => t.mediaKind);
  const now = new Date();
  return (
    <div className="page">
      <p className={styles.profileKicker}>Sélection</p>
      <h1 className={styles.pageTitle}>{c.title}</h1>
      <p className="muted">{c.description ? `${c.description} · ` : ""}{plural(items.length, "message", "messages")}</p>
      <div className="section">
        <div className={feed.grid}>
          {items.map((t, i) => (
            <VideoCard key={t.id} teaching={t} priority={i < 4} now={now} />
          ))}
        </div>
      </div>
    </div>
  );
}
