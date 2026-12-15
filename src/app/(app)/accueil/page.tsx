import type { Metadata } from "next";
import { HomeFeed } from "@/components/feed/HomeFeed";
import { FEED_PAGE_SIZE } from "@/lib/layout";
import { getFeatured, getLives, getOrganizations, getPreachers, getRankings, getShortTeachings, getTeachings, getThemes } from "@/lib/api-server";
import { ROW_MAX } from "@/lib/rows";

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
  const [first, featured, themes, shorts, trending, lives, recent, preachers, churches] = await Promise.all([
    getTeachings({ seed, page: 1, limit: FEED_PAGE_SIZE }),
    getFeatured(),
    getThemes(),
    getShortTeachings(`${seed}-courts`),
    // Un de plus que la rangée : signale qu'il y en a d'autres (tuile « Voir tout »)
    getRankings("trending", 7, ROW_MAX + 1),
    // Rangée « En direct » : lives en cours et programmés (7 jours), complétée en temps réel
    getLives(undefined, revalidate),
    // Rangées « Nouveautés » (ordre de publication), « Pasteurs » et « Églises »
    getTeachings({ page: 1, limit: ROW_MAX + 1 }),
    getPreachers({ limit: 16 }),
    getOrganizations({ limit: 16 }),
  ]);

  return (
    <>
      <HomeFeed
        seed={seed}
        initial={first}
        themes={themes ?? []}
        shorts={shorts?.items ?? []}
        shortsTotal={shorts?.complete ? shorts.items.length : null}
        trending={(trending?.items ?? []).filter((t) => t.mediaKind)}
        collections={(featured?.collections ?? []).filter((c) => c.items.some((t) => t.mediaKind))}
        lives={lives?.items ?? []}
        featured={featured?.heroes?.length ? featured.heroes : featured?.hero ? [featured.hero] : []}
        recent={recent?.items ?? []}
        preachers={preachers?.items ?? []}
        churches={churches?.items ?? []}
        renderedAt={now.toISOString()}
      />
    </>
  );
}
