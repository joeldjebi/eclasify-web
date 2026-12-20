import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { HomeFeed } from "@/components/feed/HomeFeed";
import { FEED_PAGE_SIZE } from "@/lib/layout";
import { visitSeed, getFeatured, getFeaturedTestimonies, getLives, getNeeds, getOrganizations, getRankings, getShortTeachings, getTeachings, getThemes } from "@/lib/api-server";
import { ROW_MAX } from "@/lib/rows";
import { shuffleBySeed, subSeed } from "@/lib/visit-seed";

export const revalidate = 120;

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("HomeFeed");
  return { title: t("title"), description: t("metaDescription"), alternates: { canonical: "/accueil" } };
}

export default async function Accueil() {
  const now = new Date();
  // Graine de la visite : nouvelle à chaque ouverture, stable pendant la visite (reprise par le défilement infini)
  const seed = await visitSeed();
  const [first, featured, themes, shorts, trending, lives, recent, churches, needs, testimonies] = await Promise.all([
    getTeachings({ seed, page: 1, limit: FEED_PAGE_SIZE }),
    getFeatured(),
    getThemes({ nonEmpty: true }),
    getShortTeachings(subSeed(seed, "courts")),
    // Un de plus que la rangée : signale qu'il y en a d'autres (tuile « Voir tout »)
    getRankings("trending", 7, ROW_MAX + 1),
    // Rangée « En direct » : lives en cours et programmés (7 jours), complétée en temps réel
    getLives(undefined, revalidate),
    // Rangée « Nouveautés » (ordre de publication)
    getTeachings({ page: 1, limit: ROW_MAX + 1 }),
    // « Découvrir une église » : ordre aléatoire de la visite (indépendant de la taille)
    getOrganizations({ limit: 16, seed: subSeed(seed, "eglises") }),
    // « Pour ce que vous vivez » et « Ce message a touché des vies »
    getNeeds(),
    getFeaturedTestimonies(10),
  ]);

  // « Pour ce que vous vivez » : thèmes dans un ordre aléatoire, stable pendant la visite ; le premier
  // onglet arrive avec la page (10 messages + 1 pour « Voir tout »)
  const needList = shuffleBySeed(needs?.items ?? [], subSeed(seed, "besoins"));
  const firstNeed = needList[0];
  const firstNeedPage = firstNeed ? await getTeachings({ theme: firstNeed.themeSlug, limit: ROW_MAX + 1, seed: subSeed(seed, firstNeed.themeSlug) }) : null;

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
        churches={churches?.items ?? []}
        needs={needList}
        needsInitial={firstNeed && firstNeedPage ? { themeSlug: firstNeed.themeSlug, page: firstNeedPage } : null}
        testimonies={testimonies?.items ?? []}
        renderedAt={now.toISOString()}
      />
    </>
  );
}
