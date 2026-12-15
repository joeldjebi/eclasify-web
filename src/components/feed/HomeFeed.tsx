"use client";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { formatDuration, seriesLabel } from "@/lib/format";
import { FEED_PAGE_SIZE as PAGE_SIZE, gridColumns } from "@/lib/layout";
import { capRow } from "@/lib/rows";
import { THEME_ICONS } from "@/lib/themes";
import { useApi, useMounted, useSession } from "@/lib/client/hooks";
import { api } from "@/lib/client/session";
import { getAllProgress } from "@/lib/client/storage";
import type { LivePublic } from "@/lib/lives";
import type { Featured, Follows, HistoryItem, OrganizationCard, Page, PreacherCard, SeriesCard, Teaching, Theme } from "@/lib/types";
import { ChurchTile, PreacherTile, SeriesTile } from "../Cards";
import { Avatar, Cover, coverGradient } from "../Cover";
import { Icon } from "../Icon";
import { LiveRow } from "../live/LiveRow";
import { PlayButton } from "../PlayButton";
import { SeeAllTile } from "../SeeAll";
import { Segmented, type Segment } from "../Segmented";
import { Shelf, ShelfItem } from "../Shelf";
import { audienceLabel, SkeletonCard, Thumb, VideoCard } from "./VideoCard";
import styles from "./Feed.module.css";

type Collection = Featured["collections"][number];

// ── Colonnes de la grille (mêmes seuils que Feed.module.css) ──
function subscribeResize(cb: () => void) {
  window.addEventListener("resize", cb);
  return () => window.removeEventListener("resize", cb);
}
export function useGridColumns(serverColumns = 4) {
  return useSyncExternalStore(subscribeResize, () => gridColumns(window.innerWidth), () => serverColumns);
}

const withMedia = (items: Teaching[]) => items.filter((t) => t.mediaKind);

interface FeedState {
  items: Teaching[];
  page: number;
  done: boolean;
  loading: boolean;
  error: boolean;
}

/** Charge la page suivante d'un filtre. Audio / Vidéo filtrent l'ordre aléatoire du catalogue. */
async function fetchPage(filter: string, page: number, seed: string, follows: Follows | null): Promise<{ items: Teaching[]; done: boolean }> {
  if (filter === "mine") {
    const sources = [
      ...(follows?.organizations ?? []).map((o) => `organizationId=${o.id}`),
      ...(follows?.preachers ?? []).map((p) => `preacherId=${p.id}`),
    ].slice(0, 10);
    const pages = await Promise.all(sources.map((q) => api<Page<Teaching>>(`catalog/teachings?${q}&limit=30`).catch(() => null)));
    const seen = new Set<string>();
    const all: Teaching[] = [];
    for (const p of pages)
      for (const t of p?.items ?? []) {
        if (seen.has(t.id)) continue;
        seen.add(t.id);
        all.push(t);
      }
    all.sort((a, b) => (b.publishedAt ?? "").localeCompare(a.publishedAt ?? ""));
    return { items: withMedia(all), done: true };
  }
  const base = new URLSearchParams({ page: String(page), limit: String(PAGE_SIZE) });
  if (filter !== "recent") base.set("seed", seed);
  if (filter.startsWith("theme:")) base.set("theme", filter.slice(6));
  const res = await api<Page<Teaching>>(`catalog/teachings?${base.toString()}`);
  let items = withMedia(res.items);
  if (filter === "audio") items = items.filter((t) => t.mediaKind === "AUDIO");
  if (filter === "video") items = items.filter((t) => t.mediaKind === "VIDEO");
  return { items, done: res.page * res.limit >= res.total || res.items.length === 0 };
}

/** « Reprendre la lecture » : historique du compte, sinon reprises locales du visiteur. */
function useResume(): Teaching[] {
  const s = useSession();
  const mounted = useMounted();
  const { data } = useApi<Page<HistoryItem>>(s.status === "authenticated" ? "me/history?limit=12" : null);
  const [guest, setGuest] = useState<Teaching[]>([]);
  const localIds = useMemo(
    () =>
      mounted && s.status === "guest"
        ? Object.entries(getAllProgress())
            .filter(([, p]) => !p.completed && p.positionSec > 0)
            .map(([id]) => id)
            .slice(0, 5)
        : [],
    [mounted, s.status],
  );
  const key = localIds.join(",");
  useEffect(() => {
    if (!key) return;
    let alive = true;
    Promise.all(key.split(",").map((id) => api<Teaching>(`catalog/teachings/${id}`).catch(() => null))).then(
      (list) => alive && setGuest(list.filter((t): t is Teaching => !!t && !!t.mediaKind)),
    );
    return () => {
      alive = false;
    };
  }, [key]);
  if (s.status === "authenticated") return (data?.items ?? []).filter((h) => !h.progress.completed && h.mediaKind);
  return key ? guest : [];
}

function ShortsRow({ items, total }: { items: Teaching[]; total: number | null }) {
  const row = capRow(items, total);
  return (
    <Shelf id="courts-messages" title="Courts messages" href="/courts" size="tall" sub="Une parole en moins de 10 minutes">
      {row.items.map((t) => (
        <ShelfItem key={t.id}>
          <Link href={`/t/${t.id}`} className={styles.short} prefetch={false}>
            <span className={styles.shortCover}>
              <Cover src={t.coverUrl ?? t.coverWideUrl} title={t.title} rounded={false} className={styles.shortGen} />
              <span className={styles.shortShade} />
              <span className={styles.shortBy}>
                <Avatar src={t.preacher?.avatarUrl ?? t.branch.organization.logoUrl} name={t.preacher?.name ?? t.branch.organization.name} size={20} />
                <span className={styles.ellipsis}>{t.preacher?.name ?? t.branch.organization.name}</span>
              </span>
            </span>
            <span className={styles.shortTitle}>{t.title}</span>
            <span className={styles.metaSm}>{[audienceLabel(t), t.mediaKind === "AUDIO" ? "Audio" : "Vidéo"].filter(Boolean).join(" · ")}</span>
          </Link>
        </ShelfItem>
      ))}
      {row.seeAll ? (
        <ShelfItem>
          <SeeAllTile href="/courts" total={row.seeAll.total} ratio="tall" label="Courts messages" />
        </ShelfItem>
      ) : null}
    </Shelf>
  );
}

/** Rangée horizontale de cartes 16:9 : 10 au plus, puis « Voir tout » ; le titre mène à la page dédiée. */
function RowSection({
  id,
  title,
  href,
  items,
  total = null,
  progress,
  now,
  sub,
}: {
  id: string;
  title: string;
  /** Page dédiée (titre « Titre › » et tuile « Voir tout ») ; sans page, la rangée s'arrête à 10 */
  href?: string;
  items: Teaching[];
  total?: number | null;
  progress: Record<string, number>;
  now: Date;
  sub?: string;
}) {
  const row = capRow(items, total);
  if (row.items.length === 0) return null;
  return (
    <Shelf id={id} title={title} href={href} size="wide" sub={sub}>
      {row.items.map((t) => (
        <ShelfItem key={t.id}>
          <VideoCard teaching={t} progress={progress[t.id]} now={now} queue={row.items} />
        </ShelfItem>
      ))}
      {href && row.seeAll ? (
        <ShelfItem>
          <SeeAllTile href={href} total={row.seeAll.total} ratio="wide" label={title} />
        </ShelfItem>
      ) : null}
    </Shelf>
  );
}

/** Grande carte paysage du bandeau « À la une » (surtitre, titre, sous-titre, grande vignette). */
function FeatureCard({ t, kicker, priority, queue }: { t: Teaching; kicker: string; priority: boolean; queue: Teaching[] }) {
  const org = t.branch.organization;
  const who = t.preacher?.name ?? org.name;
  return (
    <article className={styles.feature}>
      <p className={styles.featureKicker}>{kicker}</p>
      <h3 className={styles.featureTitle}>
        <Link href={`/t/${t.id}`} prefetch={false}>
          {t.title}
        </Link>
      </h3>
      <p className={styles.featureSub}>{[who, t.preacher ? org.acronym ?? org.name : null].filter(Boolean).join(" · ")}</p>
      <div className={styles.featureArt}>
        <Link href={`/t/${t.id}`} className={styles.featureLink} prefetch={false} tabIndex={-1} aria-hidden="true">
          <Thumb t={t} priority={priority} />
          <span className={styles.featureShade} />
          <span className={styles.featureNote}>{[t.mediaKind === "VIDEO" ? "Vidéo" : "Audio", t.durationSec ? formatDuration(t.durationSec) : null].filter(Boolean).join(" · ")}</span>
        </Link>
        <PlayButton teaching={t} queue={queue} className={styles.featurePlay} size={20} />
      </div>
    </article>
  );
}

/** Tuiles colorées des thèmes (comme les catégories « Parcourir » d'une app de musique). */
function ThemesRow({ themes }: { themes: Theme[] }) {
  if (themes.length === 0) return null;
  return (
    <Shelf id="themes-accueil" title="Thèmes" href="/explorer" size="lg">
      {themes.map((t) => (
        <ShelfItem key={t.id}>
          <Link href={`/theme/${t.slug}`} className={styles.themeTile} style={{ background: coverGradient(t.name) }} prefetch={false}>
            <span className={styles.themeIcon}>
              <Icon name={THEME_ICONS[t.iconKey ?? ""] ?? "sparkles"} size={22} />
            </span>
            <span className={styles.themeName}>{t.name}</span>
          </Link>
        </ShelfItem>
      ))}
    </Shelf>
  );
}

/** Séries et podcasts présents dans les messages reçus (un seul par série). */
function seriesOf(lists: Teaching[][]): { s: SeriesCard; cover: string | null; sub: string }[] {
  const out = new Map<string, { s: SeriesCard; cover: string | null; sub: string }>();
  for (const list of lists)
    for (const t of list) if (t.series && !out.has(t.series.id)) out.set(t.series.id, { s: t.series, cover: t.coverUrl ?? null, sub: t.branch.organization.name });
  return [...out.values()];
}

/**
 * Accueil façon Apple : grand titre, contrôle segmenté (Tout · Audio · Vidéo · Mes églises),
 * bandeau « À la une » en grandes cartes paysage, puis rangées (En direct, Reprendre, Tendances,
 * Nouveautés, Courts messages, sélections, Séries, Pasteurs, Églises, Thèmes) et, pour finir, tous
 * les messages en grille (ordre aléatoire stable, défilement infini).
 */
export function HomeFeed({
  seed,
  initial,
  themes,
  shorts,
  shortsTotal = null,
  trending = [],
  collections,
  lives = [],
  featured = [],
  recent = [],
  preachers = [],
  churches = [],
  renderedAt,
}: {
  seed: string;
  initial: Page<Teaching> | null;
  themes: Theme[];
  shorts: Teaching[];
  /** Nombre exact de courts messages, s'il est connu */
  shortsTotal?: number | null;
  /** Tendances de la semaine (11 au plus : le 11e signale qu'il y en a d'autres) */
  trending?: Teaching[];
  collections: Collection[];
  /** Lives en cours et programmés (rangée « En direct », masquée s'il n'y en a pas) */
  lives?: LivePublic[];
  /** Messages mis en avant par l'équipe (bandeau « À la une ») */
  featured?: Teaching[];
  /** Derniers messages publiés (rangée « Nouveautés ») */
  recent?: Teaching[];
  preachers?: PreacherCard[];
  churches?: OrganizationCard[];
  renderedAt: string;
}) {
  const s = useSession();
  const mounted = useMounted();
  const columns = useGridColumns();
  const now = useMemo(() => new Date(renderedAt), [renderedAt]);
  const [filter, setFilter] = useState("all");
  const initialState = useMemo<FeedState>(
    () => ({
      items: withMedia(initial?.items ?? []),
      page: initial ? 1 : 0,
      done: initial ? initial.page * initial.limit >= initial.total : false,
      loading: false,
      error: false,
    }),
    [initial],
  );
  const [feed, setFeed] = useState<FeedState>(initialState);
  const follows = useApi<Follows>(s.status === "authenticated" ? "me/follows" : null);
  const resume = useResume();
  const progress = useMemo(() => {
    if (!mounted) return {} as Record<string, number>;
    const out: Record<string, number> = {};
    for (const [id, p] of Object.entries(getAllProgress())) if (p.durationSec && !p.completed && p.positionSec > 0) out[id] = p.positionSec / p.durationSec;
    return out;
  }, [mounted]);

  const busy = useRef(false);
  const filterRef = useRef(filter);
  useEffect(() => {
    filterRef.current = filter;
  }, [filter]);

  const loadMore = useCallback(
    async (f: string, fromState: FeedState) => {
      if (busy.current || fromState.done) return;
      busy.current = true;
      setFeed((st) => ({ ...st, loading: true, error: false }));
      try {
        let page = fromState.page;
        let added: Teaching[] = [];
        let done = false;
        // Audio / Vidéo : quelques pages de suite si le filtre en garde peu
        for (let i = 0; i < 3 && !done && added.length < PAGE_SIZE / 2; i++) {
          page += 1;
          const r = await fetchPage(f, page, seed, follows.data);
          added = added.concat(r.items);
          done = r.done;
          if (f !== "audio" && f !== "video") break;
        }
        if (filterRef.current !== f) return;
        setFeed((st) => {
          const seen = new Set(st.items.map((t) => t.id));
          return { items: st.items.concat(added.filter((t) => !seen.has(t.id))), page, done, loading: false, error: false };
        });
      } catch {
        if (filterRef.current === f) setFeed((st) => ({ ...st, loading: false, error: true }));
      } finally {
        busy.current = false;
      }
    },
    [seed, follows.data],
  );

  const choose = (key: string) => {
    if (key === filter) return;
    setFilter(key);
    window.scrollTo({ top: 0 });
    busy.current = false;
    if (key === "all") {
      setFeed(initialState);
      return;
    }
    const empty: FeedState = { items: [], page: 0, done: false, loading: true, error: false };
    setFeed(empty);
    filterRef.current = key;
    void loadMore(key, empty);
  };

  // Défilement infini : la sentinelle déclenche la page suivante
  const sentinel = useRef<HTMLDivElement>(null);
  const feedRef = useRef(feed);
  useEffect(() => {
    feedRef.current = feed;
  }, [feed]);
  useEffect(() => {
    const el = sentinel.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) void loadMore(filterRef.current, feedRef.current);
      },
      { rootMargin: "800px 0px" },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [loadMore, filter, feed.page, feed.loading]);

  const segments: Segment[] = [
    { key: "all", label: "Tout" },
    { key: "audio", label: "Audio" },
    { key: "video", label: "Vidéo" },
    ...(s.status === "authenticated" ? [{ key: "mine", label: "Mes églises" }] : []),
  ];

  const isAll = filter === "all";
  const showSkeleton = feed.loading || (!feed.done && feed.items.length === 0 && !feed.error);
  const allMedia = useMemo(() => withMedia(initial?.items ?? []), [initial]);
  // « À la une » : sélection de l'équipe, sinon tendances puis nouveautés (6 au plus, sans doublon)
  const hero = useMemo(() => {
    const seen = new Set<string>();
    const pool = featured.length > 0 ? withMedia(featured) : [...withMedia(trending), ...withMedia(recent), ...allMedia];
    return pool.filter((t) => (seen.has(t.id) ? false : (seen.add(t.id), true))).slice(0, 6);
  }, [featured, trending, recent, allMedia]);
  const series = seriesOf([recent, trending, allMedia]);

  return (
    <div className={`page ${styles.feed}`}>
      <header className={styles.pageHead}>
        <h1 className="large-title">Accueil</h1>
        <Segmented label="Type de messages" segments={segments} active={filter} onChange={choose} />
      </header>

      {isAll ? (
        <>
          {hero.length > 0 ? (
            <Shelf id="a-la-une" title="À la une" size="feature">
              {hero.map((t, i) => (
                <ShelfItem key={t.id}>
                  <FeatureCard t={t} kicker={featured.length > 0 ? "À la une" : t.series ? seriesLabel(t.series.type) : i === 0 ? "À découvrir" : "Recommandé"} priority={i < 2} queue={hero} />
                </ShelfItem>
              ))}
            </Shelf>
          ) : null}
          <LiveRow initial={lives} />
          {resume.length > 0 ? <RowSection id="reprendre" title="Reprendre la lecture" href="/bibliotheque" items={resume} progress={progress} now={now} /> : null}
          {trending.length >= 3 ? <RowSection id="tendances" title="Tendances" href="/tendances" items={trending} progress={progress} now={now} sub="Les plus écoutés cette semaine" /> : null}
          <RowSection id="nouveautes" title="Nouveautés" items={withMedia(recent)} progress={progress} now={now} sub="Les derniers messages publiés" />
          {shorts.length >= 3 ? <ShortsRow items={shorts} total={shortsTotal} /> : null}
          {collections.map((c) => (
            <RowSection
              key={c.id}
              id={`col-${c.id}`}
              title={c.title}
              href={`/collection/${c.slug}`}
              items={withMedia(c.items)}
              total={withMedia(c.items).length}
              progress={progress}
              now={now}
            />
          ))}
          {series.length > 0 ? (
            <Shelf id="series-accueil" title="Séries & podcasts" href="/format/series" size="md">
              {series.slice(0, 12).map(({ s: x, cover, sub }) => (
                <ShelfItem key={x.id}>
                  <SeriesTile series={x} cover={cover} subtitle={sub} />
                </ShelfItem>
              ))}
            </Shelf>
          ) : null}
          {preachers.length > 0 ? (
            <Shelf id="pasteurs-accueil" title="Pasteurs" href="/pasteurs" size="person">
              {preachers.map((p) => (
                <ShelfItem key={p.id}>
                  <PreacherTile preacher={p} />
                </ShelfItem>
              ))}
            </Shelf>
          ) : null}
          {churches.length > 0 ? (
            <Shelf id="eglises-accueil" title="Églises" href="/explorer#eglises" size="person">
              {churches.map((o) => (
                <ShelfItem key={o.id}>
                  <ChurchTile org={o} variant="circle" />
                </ShelfItem>
              ))}
            </Shelf>
          ) : null}
          <ThemesRow themes={themes} />
        </>
      ) : null}

      <section className={styles.all} aria-labelledby="tous-les-messages">
        <h2 id="tous-les-messages" className="section-title">
          {isAll ? "Tous les messages" : filter === "audio" ? "Messages audio" : filter === "video" ? "Messages vidéo" : "Dans vos églises"}
        </h2>
        {feed.items.length > 0 ? (
          <div className={styles.grid}>
            {feed.items.map((t, j) => (
              <VideoCard key={t.id} teaching={t} progress={progress[t.id]} priority={!isAll && j < columns} now={now} />
            ))}
          </div>
        ) : null}

        {showSkeleton ? (
          <div className={styles.grid} aria-busy="true" aria-label="Chargement des messages">
            {Array.from({ length: columns * (feed.items.length === 0 ? 3 : 1) }, (_, i) => (
              <SkeletonCard key={i} />
            ))}
          </div>
        ) : null}

        {!feed.loading && feed.done && feed.items.length === 0 ? (
          <div className={styles.empty}>
            <p className={styles.emptyTitle}>{filter === "mine" ? "Rien de nouveau dans vos églises" : "Aucun message pour ce filtre"}</p>
            <p>{filter === "mine" ? "Suivez des églises et des pasteurs depuis Explorer." : "Essayez un autre filtre, ou revenez bientôt."}</p>
            <Link href="/explorer" className="btn btn-soft btn-sm">
              Explorer
            </Link>
          </div>
        ) : null}

        {feed.error ? (
          <div className={styles.empty}>
            <p>Les messages prennent un peu de temps à arriver.</p>
            <button type="button" className="btn btn-soft btn-sm" onClick={() => void loadMore(filter, { ...feed, error: false })}>
              Réessayer
            </button>
          </div>
        ) : null}

        <div ref={sentinel} className={styles.sentinel} aria-hidden="true" />
      </section>
    </div>
  );
}
