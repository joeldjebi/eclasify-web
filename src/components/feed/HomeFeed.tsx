"use client";
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { formatDuration, seriesKind } from "@/lib/format";
import { FEED_PAGE_SIZE as PAGE_SIZE, gridColumns } from "@/lib/layout";
import { capRow, withoutSeen } from "@/lib/rows";
import { rotateBySeed } from "@/lib/visit-seed";
import { THEME_ICONS } from "@/lib/themes";
import { useApi, useMounted, useSession } from "@/lib/client/hooks";
import { api } from "@/lib/client/session";
import { getAllProgress } from "@/lib/client/storage";
import type { Need, TestimonyPublic } from "@/lib/impact";
import type { LivePublic } from "@/lib/lives";
import type { Featured, Follows, HistoryItem, OrganizationCard, Page, SeriesCard, Teaching, Theme } from "@/lib/types";
import { ChurchTile, SeriesTile } from "../Cards";
import { FeaturedTestimonyCard } from "../impact/Testimonies";
import { ContentLangBadge } from "../ContentLangBadge";
import { Avatar, Cover, coverGradient } from "../Cover";
import { Icon } from "../Icon";
import { LiveRow } from "../live/LiveRow";
import { PlayButton } from "../PlayButton";
import { SeeAllTile } from "../SeeAll";
import { Segmented, type Segment } from "../Segmented";
import { Shelf, ShelfItem } from "../Shelf";
import { NeedsRow, type NeedShelfInitial } from "./NeedsTabs";
import { audienceLabel, SkeletonCard, Thumb, useFullTranslator, VideoCard } from "./VideoCard";

export { NeedsRow };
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
  const t = useTranslations("HomeFeed");
  const tc = useTranslations("Common");
  const full = useFullTranslator();
  const locale = useLocale();
  const row = capRow(items, total);
  return (
    <Shelf id="courts-messages" title={t("shorts.title")} href="/courts" size="tall" sub={t("shorts.sub")}>
      {row.items.map((x) => (
        <ShelfItem key={x.id}>
          <Link href={`/t/${x.id}`} className={styles.short} prefetch={false}>
            <span className={styles.shortCover}>
              <Cover src={x.coverUrl ?? x.coverWideUrl} title={x.title} rounded={false} className={styles.shortGen} />
              <span className={styles.shortShade} />
              <span className={styles.shortBy}>
                <Avatar src={x.preacher?.avatarUrl ?? x.branch.organization.logoUrl} name={x.preacher?.name ?? x.branch.organization.name} size={20} />
                <span className={styles.ellipsis}>{x.preacher?.name ?? x.branch.organization.name}</span>
              </span>
            </span>
            <span className={styles.shortTitle}>{x.title}</span>
            <span className={styles.metaSm}>
              {[audienceLabel(x, full, locale), tc(x.mediaKind === "AUDIO" ? "mediaKind.AUDIO" : "mediaKind.VIDEO")].filter(Boolean).join(" · ")}
              <ContentLangBadge language={x.language} className={styles.langBadge} />
            </span>
          </Link>
        </ShelfItem>
      ))}
      {row.seeAll ? (
        <ShelfItem>
          <SeeAllTile href="/courts" total={row.seeAll.total} ratio="tall" label={t("shorts.title")} />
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
  const tc = useTranslations("Common");
  const locale = useLocale();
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
      <p className={styles.featureSub}>
        {[who, t.preacher ? org.acronym ?? org.name : null].filter(Boolean).join(" · ")}
        <ContentLangBadge language={t.language} className={styles.langBadge} />
      </p>
      <div className={styles.featureArt}>
        <Link href={`/t/${t.id}`} className={styles.featureLink} prefetch={false} tabIndex={-1} aria-hidden="true">
          <Thumb t={t} priority={priority} />
          <span className={styles.featureShade} />
          <span className={styles.featureNote}>{[tc(t.mediaKind === "VIDEO" ? "mediaKind.VIDEO" : "mediaKind.AUDIO"), t.durationSec ? formatDuration(t.durationSec, locale) : null].filter(Boolean).join(" · ")}</span>
        </Link>
        <PlayButton teaching={t} queue={queue} className={styles.featurePlay} size={20} />
      </div>
    </article>
  );
}

/** Tuiles colorées des thèmes (comme les catégories « Parcourir » d'une app de musique). */
function ThemesRow({ themes }: { themes: Theme[] }) {
  const tr = useTranslations("HomeFeed");
  if (themes.length === 0) return null;
  return (
    <Shelf id="themes-accueil" title={tr("themes")} href="/explorer" size="lg">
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

/** « Ce message a touché des vies » : témoignages publiés, en grandes cartes citation. */
export function TestimoniesRow({ items }: { items: TestimonyPublic[] }) {
  const tr = useTranslations("HomeFeed");
  const list = items.filter((t) => t.teaching && t.text?.trim());
  if (list.length === 0) return null;
  return (
    <Shelf id="touche-des-vies" title={tr("testimonies.title")} size="feature" sub={tr("testimonies.sub")}>
      {list.map((t) => (
        <ShelfItem key={t.id}>
          <FeaturedTestimonyCard t={t} />
        </ShelfItem>
      ))}
    </Shelf>
  );
}

/** « Nouveautés de vos églises » : derniers messages des églises et pasteurs suivis (connecté). */
function useFollowedRecent(follows: Follows | null): Teaching[] {
  const [items, setItems] = useState<Teaching[]>([]);
  const key = follows ? [...follows.organizations.map((o) => o.id), ...follows.preachers.map((p) => p.id)].join(",") : "";
  useEffect(() => {
    if (!key || !follows) return;
    let alive = true;
    fetchPage("mine", 1, "", follows)
      .then((r) => alive && setItems(r.items))
      .catch(() => undefined);
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- relancé quand la liste des abonnements change
  }, [key]);
  return key ? items : [];
}

/** Séries et podcasts présents dans les messages reçus (un seul par série). */
function seriesOf(lists: Teaching[][]): { s: SeriesCard; cover: string | null; sub: string }[] {
  const out = new Map<string, { s: SeriesCard; cover: string | null; sub: string }>();
  for (const list of lists)
    for (const t of list) if (t.series && !out.has(t.series.id)) out.set(t.series.id, { s: t.series, cover: t.coverUrl ?? null, sub: t.branch.organization.name });
  return [...out.values()];
}

/**
 * Accueil façon Apple, centré sur l'impact des messages plutôt que sur leur popularité : grand titre,
 * contrôle segmenté (Tout · Audio · Vidéo · Mes églises), puis toujours en premier En direct (lives
 * en cours et à venir), bandeau « À la une », Reprendre la lecture, Pour ce que vous vivez, Ce message a touché des vies, Nouveautés (de vos
 * églises), Séries & podcasts, Courts messages et sélections, Découvrir une église et, discrète en
 * bas, une seule rangée Tendances ; enfin tous les messages en grille (défilement infini).
 * Les classements (plus aimés, plus partagés, en progression) vivent dans Tendances / Explorer.
 * Une rangée vide ne s'affiche pas.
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
  churches = [],
  needs = [],
  needsInitial = null,
  testimonies = [],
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
  /** « Découvrir une église » : églises du catalogue, mélangées par jour (pas par taille) */
  churches?: OrganizationCard[];
  /** « Pour ce que vous vivez » (GET /catalog/needs?nonEmpty=true) */
  needs?: Need[];
  /** Messages du premier besoin, chargés côté serveur (le premier onglet s'affiche sans attente) */
  needsInitial?: NeedShelfInitial | null;
  /** « Ce message a touché des vies » (GET /testimonies/featured) */
  testimonies?: TestimonyPublic[];
  renderedAt: string;
}) {
  const s = useSession();
  const t = useTranslations("HomeFeed");
  const tc = useTranslations("Common");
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
  const followedRecent = useFollowedRecent(s.status === "authenticated" ? follows.data : null);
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
    { key: "all", label: t("filters.all") },
    { key: "audio", label: tc("mediaKind.AUDIO") },
    { key: "video", label: tc("mediaKind.VIDEO") },
    ...(s.status === "authenticated" ? [{ key: "mine", label: t("filters.mine") }] : []),
  ];

  const isAll = filter === "all";
  const showSkeleton = feed.loading || (!feed.done && feed.items.length === 0 && !feed.error);
  const allMedia = useMemo(() => withMedia(initial?.items ?? []), [initial]);
  // « À la une » : sélection de l'équipe, sinon tendances puis nouveautés (6 au plus, sans doublon)
  // Choix du Super Admin : leur ordre est voulu, seul celui montré en premier tourne à chaque visite
  // (décalage circulaire par la graine) ; sans sélection, le choix automatique tourne de la même façon.
  const hero = useMemo(() => {
    const seen = new Set<string>();
    const curated = featured.length > 0;
    const pool = curated ? withMedia(featured) : [...withMedia(trending), ...withMedia(recent), ...allMedia];
    const unique = pool.filter((t) => (seen.has(t.id) ? false : (seen.add(t.id), true)));
    return curated ? rotateBySeed(unique, seed).slice(0, 6) : rotateBySeed(unique.slice(0, 6), seed);
  }, [featured, trending, recent, allMedia, seed]);
  const series = seriesOf([recent, trending, allMedia]);
  // Pas deux fois le même message dans deux rangées voisines : les courts messages écartent ceux de
  // « Nouveautés » (s'il en reste assez pour la rangée)
  const shortsRow = useMemo(() => withoutSeen(shorts, recent.slice(0, 10).map((t) => t.id), 3), [shorts, recent]);

  return (
    <div className={`page ${styles.feed}`}>
      <header className={styles.pageHead}>
        <h1 className="large-title">{t("title")}</h1>
        <Segmented label={t("filterLabel")} segments={segments} active={filter} onChange={choose} />
      </header>

      {isAll ? (
        <>
          {/* Les directs : uniquement dans la vue « Tout », juste au-dessus de « À la une » */}
          <LiveRow initial={lives} />

          {hero.length > 0 ? (
            <Shelf id="a-la-une" title={t("featured")} size="feature">
              {hero.map((x, i) => (
                <ShelfItem key={x.id}>
                  <FeatureCard
                    t={x}
                    kicker={featured.length > 0 ? t("featured") : x.series ? tc(`seriesType.${seriesKind(x.series.type)}`) : i === 0 ? t("discover") : t("recommended")}
                    priority={i < 2}
                    queue={hero}
                  />
                </ShelfItem>
              ))}
            </Shelf>
          ) : null}
          {resume.length > 0 ? <RowSection id="reprendre" title={t("resume")} href="/bibliotheque" items={resume} progress={progress} now={now} /> : null}
          {needs.length > 0 ? <NeedsRow needs={needs} initial={needsInitial} progress={progress} now={now} seed={seed} /> : <ThemesRow themes={themes} />}
          <TestimoniesRow items={testimonies} />
          {followedRecent.length > 0 ? (
            <RowSection id="nouveautes" title={t("followedNew.title")} items={followedRecent} progress={progress} now={now} sub={t("followedNew.sub")} />
          ) : (
            <RowSection id="nouveautes" title={t("recent.title")} items={withMedia(recent)} progress={progress} now={now} sub={t("recent.sub")} />
          )}
          {series.length > 0 ? (
            <Shelf id="series-accueil" title={t("series")} href="/format/series" size="md">
              {series.slice(0, 12).map(({ s: x, cover, sub }) => (
                <ShelfItem key={x.id}>
                  <SeriesTile series={x} cover={cover} subtitle={sub} />
                </ShelfItem>
              ))}
            </Shelf>
          ) : null}
          {shortsRow.length >= 3 ? <ShortsRow items={shortsRow} total={shortsTotal} /> : null}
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
          {churches.length > 0 ? (
            <Shelf id="decouvrir-eglise" title={t("discoverChurch.title")} href="/explorer#eglises" size="person" sub={t("discoverChurch.sub")}>
              {churches.map((o) => (
                <ShelfItem key={o.id}>
                  <ChurchTile org={o} variant="circle" />
                </ShelfItem>
              ))}
            </Shelf>
          ) : null}
          {trending.length >= 3 ? <RowSection id="tendances" title={t("trending.title")} href="/tendances" items={trending} progress={progress} now={now} sub={t("trending.sub")} /> : null}
        </>
      ) : null}

      <section className={styles.all} aria-labelledby="tous-les-messages">
        <h2 id="tous-les-messages" className="section-title">
          {t(isAll ? "allTitle.all" : filter === "audio" ? "allTitle.audio" : filter === "video" ? "allTitle.video" : "allTitle.mine")}
        </h2>
        {feed.items.length > 0 ? (
          <div className={styles.grid}>
            {feed.items.map((x, j) => (
              <VideoCard key={x.id} teaching={x} progress={progress[x.id]} priority={!isAll && j < columns} now={now} />
            ))}
          </div>
        ) : null}

        {showSkeleton ? (
          <div className={styles.grid} aria-busy="true" aria-label={t("loadingMessages")}>
            {Array.from({ length: columns * (feed.items.length === 0 ? 3 : 1) }, (_, i) => (
              <SkeletonCard key={i} />
            ))}
          </div>
        ) : null}

        {!feed.loading && feed.done && feed.items.length === 0 ? (
          <div className={styles.empty}>
            <p className={styles.emptyTitle}>{filter === "mine" ? t("empty.mineTitle") : t("empty.filterTitle")}</p>
            <p>{filter === "mine" ? t("empty.mineText") : t("empty.filterText")}</p>
            <Link href="/explorer" className="btn btn-soft btn-sm">
              {t("explore")}
            </Link>
          </div>
        ) : null}

        {feed.error ? (
          <div className={styles.empty}>
            <p>{t("slow")}</p>
            <button type="button" className="btn btn-soft btn-sm" onClick={() => void loadMore(filter, { ...feed, error: false })}>
              {tc("retry")}
            </button>
          </div>
        ) : null}

        <div ref={sentinel} className={styles.sentinel} aria-hidden="true" />
      </section>
    </div>
  );
}
