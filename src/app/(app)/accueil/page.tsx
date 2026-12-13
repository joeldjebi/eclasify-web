import type { Metadata } from "next";
import { PreacherTile, SeriesTile } from "@/components/Cards";
import { FeaturedHero } from "@/components/FeaturedHero";
import { FromYourChurches, Greeting, ResumeShelf } from "@/components/HomeClient";
import { Shelf, ShelfItem } from "@/components/Shelf";
import { TeachingShelf } from "@/components/TeachingShelf";
import { getFeatured, getPreachers, getRankings, getTeachings } from "@/lib/api-server";
import type { SeriesCard, Teaching } from "@/lib/types";

export const revalidate = 120;

export const metadata: Metadata = {
  title: "Accueil",
  description: "Les prédications du moment : à la une, tendances, pasteurs et nouveautés des églises.",
  alternates: { canonical: "/accueil" },
};

const media = (items: Teaching[] | undefined) => (items ?? []).filter((t) => t.mediaKind);

export default async function Accueil() {
  const [featured, trending, liked, shared, rising, pool, preachers] = await Promise.all([
    getFeatured(),
    getRankings("trending", 7, 12),
    getRankings("most_liked", 7, 12),
    getRankings("most_shared", 7, 12),
    getRankings("rising", 7, 12),
    getTeachings({ limit: 60 }),
    getPreachers({ limit: 12 }),
  ]);

  const trendItems = media(trending?.items);
  const all = media(pool?.items);
  // « À la une » : choix de l'équipe Eclesify (GET /catalog/featured), sinon automatique (1er des tendances)
  const hero = featured?.hero ?? trendItems[0] ?? all[0] ?? null;
  const notHero = (l: Teaching[]) => l.filter((t) => t.id !== hero?.id);

  const short = all.filter((t) => (t.durationSec ?? 0) > 0 && (t.durationSec ?? 0) < 600);
  const seriesMap = new Map<string, { s: SeriesCard; cover: string | null | undefined; org: string }>();
  for (const t of pool?.items ?? []) {
    if (t.series && !seriesMap.has(t.series.id)) {
      seriesMap.set(t.series.id, { s: t.series, cover: t.coverUrl, org: t.preacher?.name ?? t.branch.organization.name });
    }
  }
  const unavailable = !trending && !pool;

  return (
    <div className="page">
      <Greeting />
      {unavailable ? (
        <p className="notice section">Les messages prennent un peu de temps à arriver. Actualisez la page dans un instant.</p>
      ) : null}
      <ResumeShelf />
      {hero ? <FeaturedHero teaching={hero} queue={notHero(trendItems)} /> : null}
      {featured?.collections.map((c) => (
        <TeachingShelf key={c.id} title={c.title} items={media(c.items)} />
      ))}
      <TeachingShelf title="Tendances cette semaine" items={notHero(trendItems)} href="/tendances" ranked />
      {preachers && preachers.items.length > 0 ? (
        <Shelf title="Pasteurs à découvrir" href="/explorer#pasteurs" size="person">
          {preachers.items.map((p) => (
            <ShelfItem key={p.id}>
              <PreacherTile preacher={p} />
            </ShelfItem>
          ))}
        </Shelf>
      ) : null}
      <FromYourChurches pool={all} />
      <TeachingShelf title="Les plus aimés" items={notHero(media(liked?.items))} href="/tendances?type=most_liked" />
      <TeachingShelf title="Les plus partagés" items={notHero(media(shared?.items))} href="/tendances?type=most_shared" />
      <TeachingShelf title="En progression" items={notHero(media(rising?.items))} href="/tendances?type=rising" />
      {seriesMap.size > 0 ? (
        <Shelf title="Séries & podcasts" size="md">
          {[...seriesMap.values()].map(({ s, cover, org }) => (
            <ShelfItem key={s.id}>
              <SeriesTile series={s} cover={cover} subtitle={org} />
            </ShelfItem>
          ))}
        </Shelf>
      ) : null}
      <TeachingShelf title="Courts messages (moins de 10 min)" items={short.slice(0, 16)} />
      <TeachingShelf title="Nouveautés" items={notHero(all).slice(0, 16)} href="/explorer" />
    </div>
  );
}
