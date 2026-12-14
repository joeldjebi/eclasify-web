"use client";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { FEED_PAGE_SIZE as PAGE_SIZE, gridColumns, interleaveRows } from "@/lib/layout";
import { capRow } from "@/lib/rows";
import { useApi, useMounted, useSession } from "@/lib/client/hooks";
import { api } from "@/lib/client/session";
import { getAllProgress } from "@/lib/client/storage";
import type { LivePublic } from "@/lib/lives";
import type { Featured, Follows, HistoryItem, Page, Teaching, Theme } from "@/lib/types";
import { Avatar, Cover } from "../Cover";
import { Icon, type IconName } from "../Icon";
import { LiveRow } from "../live/LiveRow";
import { SeeAllTile, TitleLink } from "../SeeAll";
import { ChipsBar, type Chip } from "./ChipsBar";
import { audienceLabel, SkeletonCard, VideoCard } from "./VideoCard";
import styles from "./Feed.module.css";

type Collection = Featured["collections"][number];
type Special = { kind: "shorts" } | { kind: "trending" } | { kind: "collection"; c: Collection };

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

function RowHead({ id, icon, title, href, sub }: { id: string; icon: IconName; title: string; href: string; sub?: string }) {
  return (
    <div className={styles.specialHead}>
      <span className={styles.specialIcon}>
        <Icon name={icon} size={20} />
      </span>
      <h2 id={id} className={styles.specialTitle}>
        <TitleLink href={href}>{title}</TitleLink>
      </h2>
      {sub ? <span className={styles.specialSub}>{sub}</span> : null}
    </div>
  );
}

function ShortsRow({ items, total }: { items: Teaching[]; total: number | null }) {
  const row = capRow(items, total);
  return (
    <section className={styles.special} aria-labelledby="courts-messages">
      <RowHead id="courts-messages" icon="bolt" title="Courts messages" href="/courts" sub="Une parole en moins de 10 minutes" />
      <div className={styles.shorts} role="list">
        {row.items.map((t) => (
          <Link key={t.id} href={`/t/${t.id}`} className={styles.short} role="listitem" prefetch={false}>
            <span className={styles.shortCover}>
              <Cover src={t.coverUrl ?? t.coverWideUrl} title={t.title} rounded={false} />
              <span className={styles.shortShade} />
              <span className={styles.shortBy}>
                <Avatar src={t.preacher?.avatarUrl ?? t.branch.organization.logoUrl} name={t.preacher?.name ?? t.branch.organization.name} size={20} />
                <span className={styles.ellipsis}>{t.preacher?.name ?? t.branch.organization.name}</span>
              </span>
            </span>
            <span className={styles.shortTitle}>{t.title}</span>
            <span className={styles.metaSm}>{[audienceLabel(t), t.mediaKind === "AUDIO" ? "Audio" : "Vidéo"].filter(Boolean).join(" · ")}</span>
          </Link>
        ))}
        {row.seeAll ? (
          <div role="listitem">
            <SeeAllTile href="/courts" total={row.seeAll.total} ratio="tall" label="Courts messages" />
          </div>
        ) : null}
      </div>
    </section>
  );
}

/** Rangée horizontale de cartes : 10 au plus, puis « Voir tout » ; le titre mène à la page dédiée. */
function RowSection({
  id,
  title,
  icon,
  href,
  items,
  total = null,
  progress,
  now,
}: {
  id: string;
  title: string;
  icon: IconName;
  href: string;
  items: Teaching[];
  total?: number | null;
  progress: Record<string, number>;
  now: Date;
}) {
  const row = capRow(items, total);
  return (
    <section className={styles.special} aria-labelledby={id}>
      <RowHead id={id} icon={icon} title={title} href={href} />
      <div className={styles.rowTrack} role="list">
        {row.items.map((t) => (
          <div key={t.id} role="listitem">
            <VideoCard teaching={t} progress={progress[t.id]} now={now} />
          </div>
        ))}
        {row.seeAll ? (
          <div role="listitem">
            <SeeAllTile href={href} total={row.seeAll.total} ratio="wide" label={title} />
          </div>
        ) : null}
      </div>
    </section>
  );
}

/**
 * Accueil façon YouTube : filtres collants, grille de cartes en ordre aléatoire stable (graine),
 * défilement infini, rangées spéciales intercalées (Reprendre, Courts messages, collections).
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

  const chips: Chip[] = [
    { key: "all", label: "Tout" },
    { key: "audio", label: "Audio" },
    { key: "video", label: "Vidéo" },
    ...(s.status === "authenticated" ? [{ key: "mine", label: "Mes églises" }] : []),
    ...themes.map((t) => ({ key: `theme:${t.slug}`, label: t.name })),
    { key: "recent", label: "Récents" },
  ];

  const isAll = filter === "all";
  const specials: Special[] = isAll
    ? [
        ...(shorts.length >= 3 ? [{ kind: "shorts" as const }] : []),
        ...(trending.length >= 3 ? [{ kind: "trending" as const }] : []),
        ...collections.map((c) => ({ kind: "collection" as const, c })),
      ]
    : [];
  const blocks = interleaveRows(feed.items, columns, specials);
  const showSkeleton = feed.loading || (!feed.done && feed.items.length === 0 && !feed.error);

  return (
    <div className={styles.feed}>
      <ChipsBar chips={chips} active={filter} onChange={choose} />
      <div className={styles.body}>
        {isAll ? <LiveRow initial={lives} /> : null}
        {isAll && resume.length > 0 ? (
          <RowSection id="reprendre" title="Reprendre la lecture" icon="history" href="/bibliotheque" items={resume} progress={progress} now={now} />
        ) : null}

        {blocks.map((b, i) =>
          b.kind === "cards" ? (
            <div key={`c${i}`} className={styles.grid}>
              {b.items.map((t, j) => (
                <VideoCard key={t.id} teaching={t} progress={progress[t.id]} priority={i === 0 && j < columns} now={now} />
              ))}
            </div>
          ) : b.special.kind === "shorts" ? (
            <ShortsRow key="shorts" items={shorts} total={shortsTotal} />
          ) : b.special.kind === "trending" ? (
            <RowSection key="tendances" id="tendances" title="Tendances" icon="flame" href="/tendances" items={trending} progress={progress} now={now} />
          ) : (
            <RowSection
              key={b.special.c.id}
              id={`col-${b.special.c.id}`}
              title={b.special.c.title}
              icon="sparkles"
              href={`/collection/${b.special.c.slug}`}
              items={withMedia(b.special.c.items)}
              total={withMedia(b.special.c.items).length}
              progress={progress}
              now={now}
            />
          ),
        )}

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
            <p>{filter === "mine" ? "Suivez des églises et des pasteurs depuis Explorer." : "Essayez un autre thème, ou revenez bientôt."}</p>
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
      </div>
    </div>
  );
}
