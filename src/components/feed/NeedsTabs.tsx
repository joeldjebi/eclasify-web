"use client";
import { useTranslations } from "next-intl";
import { useEffect, useMemo, useRef, useState } from "react";
import { api } from "@/lib/client/session";
import { needIcon, needTabLabel, nonEmptyNeeds, type Need } from "@/lib/impact";
import { capRow, ROW_MAX } from "@/lib/rows";
import { subSeed } from "@/lib/visit-seed";
import type { Page, Teaching } from "@/lib/types";
import impactStyles from "../impact/Impact.module.css";
import { Icon } from "../Icon";
import { SeeAllTile } from "../SeeAll";
import { Shelf, ShelfItem } from "../Shelf";
import { SkeletonCard, VideoCard } from "./VideoCard";

/** Messages déjà chargés côté serveur pour le premier onglet. */
export interface NeedShelfInitial {
  themeSlug: string;
  page: Page<Teaching>;
}

/** Copie sans la clé (nouvel essai de chargement d'un onglet). */
function withoutKey<T>(m: Record<string, T>, k: string): Record<string, T> {
  const next = { ...m };
  delete next[k];
  return next;
}

/** Page complète d'un besoin : celle de son thème. */
export const needHref = (n: Need) => `/theme/${n.themeSlug}`;

/** Messages d'un onglet : un de plus que la rangée (et le total) pour savoir s'il faut « Voir tout ». */
export const needTeachingsPath = (themeSlug: string, seed?: string) =>
  `catalog/teachings?theme=${encodeURIComponent(themeSlug)}&limit=${ROW_MAX + 1}${seed ? `&seed=${encodeURIComponent(subSeed(seed, themeSlug))}` : ""}`;

/**
 * « Pour ce que vous vivez » : une rangée d'onglets (un par besoin, libellé court) et, sous l'onglet
 * choisi, ses messages en étagère (10 au plus, puis « Voir tout » vers la page du thème s'il y en a
 * davantage). Les besoins sans message sont écartés (API `nonEmpty`, et ici par sécurité) ; aucun
 * besoin : la section disparaît. Chaque onglet n'est chargé qu'une fois, à sa première ouverture.
 * Pendant le chargement, des cartes fantômes gardent la hauteur de la rangée : rien ne saute.
 */
export function NeedsRow({
  needs,
  initial,
  progress = {},
  now,
  seed,
}: {
  /** Graine de la visite : ordre aléatoire des messages de chaque onglet (stable pendant la visite) */
  seed?: string;
  needs: Need[];
  initial?: NeedShelfInitial | null;
  progress?: Record<string, number>;
  now?: Date;
}) {
  const t = useTranslations("NeedsTabs");
  const tc = useTranslations("Common");
  const list = useMemo(() => nonEmptyNeeds(needs), [needs]);
  const [active, setActive] = useState<string | null>(null);
  const [pages, setPages] = useState<Record<string, Page<Teaching> | "error">>(() => (initial ? { [initial.themeSlug]: initial.page } : {}));
  const box = useRef<HTMLDivElement>(null);
  const [minHeight, setMinHeight] = useState<number | undefined>(undefined);
  const need = list.find((n) => n.slug === active) ?? list[0];
  const key = need?.themeSlug;
  const state = key ? pages[key] : undefined;

  useEffect(() => {
    if (!key || state !== undefined) return;
    let alive = true;
    api<Page<Teaching>>(needTeachingsPath(key, seed))
      .then((p) => alive && setPages((m) => ({ ...m, [key]: p })))
      .catch(() => alive && setPages((m) => ({ ...m, [key]: "error" })));
    return () => {
      alive = false;
    };
  }, [key, state, seed]);

  if (!need) return null;

  const choose = (n: Need) => {
    if (n.slug === need.slug) return;
    // Garde la hauteur actuelle pendant le chargement du nouvel onglet
    setMinHeight(box.current?.offsetHeight || undefined);
    setActive(n.slug);
  };
  const onKey = (e: React.KeyboardEvent, i: number) => {
    const next = e.key === "ArrowRight" ? i + 1 : e.key === "ArrowLeft" ? i - 1 : e.key === "Home" ? 0 : e.key === "End" ? list.length - 1 : null;
    if (next === null) return;
    e.preventDefault();
    const n = list[(next + list.length) % list.length];
    choose(n);
    document.getElementById(`besoin-${n.slug}`)?.focus();
  };

  const loading = state === undefined;
  const items = state && state !== "error" ? state.items.filter((t) => t.mediaKind) : [];
  const row = capRow(items, state && state !== "error" ? state.total : null);
  const panelId = "besoins-messages";

  const tabs = (
    <div className={impactStyles.needTabs} role="tablist" aria-label={t("tabsLabel")}>
      {list.map((n, i) => {
        const selected = n.slug === need.slug;
        return (
          <button
            key={n.slug}
            id={`besoin-${n.slug}`}
            type="button"
            role="tab"
            aria-selected={selected}
            aria-controls={panelId}
            tabIndex={selected ? 0 : -1}
            title={n.label}
            className={impactStyles.needTab}
            onClick={() => choose(n)}
            onKeyDown={(e) => onKey(e, i)}
          >
            <span className={impactStyles.needIcon} aria-hidden="true">
              <Icon name={needIcon(n.icon)} size={16} />
            </span>
            <span>{needTabLabel(n)}</span>
          </button>
        );
      })}
    </div>
  );

  const message =
    state === "error" ? (
      <div className={impactStyles.needEmpty}>
        <p>{t("slow")}</p>
        <button type="button" className="btn btn-soft btn-sm" onClick={() => setPages((m) => withoutKey(m, need.themeSlug))}>
          {tc("retry")}
        </button>
      </div>
    ) : !loading && row.items.length === 0 ? (
      <div className={impactStyles.needEmpty}>
        <p>{t("empty")}</p>
      </div>
    ) : null;

  return (
    <div ref={box} style={{ minHeight: loading ? minHeight : undefined }} data-needs="">
      <Shelf
        id="pour-ce-que-vous-vivez"
        title={t("title")}
        size="wide"
        sub={t("sub")}
        toolbar={
          <>
            {tabs}
            {message}
          </>
        }
        resetKey={need.slug}
        trackId={panelId}
        busy={loading}
      >
        {loading
          ? Array.from({ length: 4 }, (_, i) => (
              <ShelfItem key={`s${i}`}>
                <SkeletonCard />
              </ShelfItem>
            ))
          : row.items.map((t) => (
              <ShelfItem key={t.id}>
                <VideoCard teaching={t} progress={progress[t.id]} now={now} queue={row.items} />
              </ShelfItem>
            ))}
        {!loading && row.seeAll ? (
          <ShelfItem>
            <SeeAllTile href={needHref(need)} total={row.seeAll.total} ratio="wide" label={need.label} />
          </ShelfItem>
        ) : null}
      </Shelf>
    </div>
  );
}
