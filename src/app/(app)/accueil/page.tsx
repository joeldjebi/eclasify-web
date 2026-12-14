import type { Metadata } from "next";
import { HomeFeed, PAGE_SIZE } from "@/components/feed/HomeFeed";
import { getFeatured, getTeachings, getThemes } from "@/lib/api-server";

export const revalidate = 120;

export const metadata: Metadata = {
  title: "Accueil",
  description: "Les prédications du moment : messages audio et vidéo des églises, courts messages, thèmes et nouveautés.",
  alternates: { canonical: "/accueil" },
};

/** Graine de l'ordre aléatoire : stable dans la journée (cache partagé), reprise par le défilement infini. */
function daySeed(now: Date) {
  return `accueil-${now.toISOString().slice(0, 10)}`;
}

export default async function Accueil() {
  const now = new Date();
  const seed = daySeed(now);
  const [first, featured, themes, pool] = await Promise.all([
    getTeachings({ seed, page: 1, limit: PAGE_SIZE }),
    getFeatured(),
    getThemes(),
    getTeachings({ seed: `${seed}-courts`, limit: 60 }),
  ]);
  const shorts = (pool?.items ?? []).filter((t) => t.mediaKind && (t.durationSec ?? 0) > 0 && (t.durationSec ?? 0) < 600);

  return (
    <>
      <h1 className="sr-only">Accueil</h1>
      <HomeFeed
        seed={seed}
        initial={first}
        themes={themes ?? []}
        shorts={shorts}
        collections={(featured?.collections ?? []).filter((c) => c.items.some((t) => t.mediaKind))}
        renderedAt={now.toISOString()}
      />
    </>
  );
}
