/**
 * Lecture du catalogue public pendant le rendu serveur (SSR/ISR). Toujours anonyme :
 * l'état personnel (J'aime, abonnements) est complété ensuite côté navigateur.
 * Une API injoignable ne casse jamais la page : on renvoie `null` et la page affiche un état doux.
 * La langue de l'interface est transmise à chaque appel par l'en-tête `Accept-Language` (le
 * contrat de l'API accepte aussi `?lang=`, mais l'API actuellement en production refuse les
 * paramètres inconnus : l'en-tête est compatible avec les deux). L'en-tête fait partie de la clé
 * du cache de `fetch` de Next : chaque langue a donc son propre cache.
 */
import { headers } from "next/headers";
import { getLocale } from "next-intl/server";
import { acceptLanguageFor, DEFAULT_LOCALE, isLocale, type Locale } from "@/i18n/config";
import { serverApiBase } from "./bff/core";
import type { LivePublic } from "./lives";
import { dailyShuffle, nonEmptyNeeds, type ImpactSummary, type Need, type TestimonyPage } from "./impact";
import { isShortTeaching } from "./rows";
import type { ShopProduct, ShopProductCard, ShopProductPage } from "./shop";
import { newVisitSeed, isVisitSeed, VISIT_HEADER } from "./visit-seed";
import type {
  CommentsPage,
  Country,
  Featured,
  OrganizationCard,
  OrganizationDetail,
  Page,
  PreacherCard,
  PreacherDetail,
  Rankings,
  RankingType,
  SeriesDetail,
  Teaching,
  Theme,
} from "./types";

/** Secondes de cache des pages publiques (les liens signés des médias durent 6 h). */
export const REVALIDATE = 120;

export function qs(params: Record<string, string | number | boolean | undefined | null>): string {
  const sp = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== null && v !== "") sp.set(k, String(v));
  }
  const s = sp.toString();
  return s ? `?${s}` : "";
}

/** Langue de la requête en cours (français hors requête, par ex. au build). */
export async function requestLang(): Promise<Locale> {
  try {
    const l = await getLocale();
    return isLocale(l) ? l : DEFAULT_LOCALE;
  } catch {
    return DEFAULT_LOCALE;
  }
}

/**
 * Langue forcée par l'appelant (`lang=fr|en` dans le chemin, ex. le plan du site) : retirée de
 * l'adresse et transmise par l'en-tête. Sans elle, la langue de la requête en cours.
 */
export function extractLang(path: string): { url: string; lang: Locale | null } {
  const m = /([?&])lang=(fr|en)(&|$)/.exec(path);
  if (!m) return { url: path, lang: null };
  const url = (path.slice(0, m.index) + (m[3] ? m[1] : "") + path.slice(m.index + m[0].length)).replace(/\?$/, "");
  return { url, lang: m[2] as Locale };
}

/**
 * Graine de la visite en cours (en-tête posé par le proxy, voir lib/visit-seed.ts). Hors requête
 * ou sans proxy (tests, build), une graine au hasard : l'ordre reste aléatoire, jamais d'erreur.
 */
export async function visitSeed(): Promise<string> {
  try {
    const v = (await headers()).get(VISIT_HEADER);
    if (isVisitSeed(v)) return v;
  } catch {
    // Hors requête
  }
  return newVisitSeed();
}

/** Un appel avec `seed` est propre à une visite : inutile (et coûteux) de le garder dans le cache de données. */
const isSeeded = (url: string) => /[?&]seed=/.test(url);

export async function serverGet<T>(path: string, revalidate: number = REVALIDATE): Promise<T | null> {
  try {
    const forced = extractLang(path);
    const url = forced.url;
    const lang = forced.lang ?? (await requestLang());
    const res = await fetch(`${serverApiBase()}/${url}`, {
      headers: { accept: "application/json", "accept-language": acceptLanguageFor(lang) },
      ...(isSeeded(url) ? { cache: "no-store" as const } : { next: { revalidate } }),
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) return null;
    return (await res.json()) as T;
  } catch {
    return null;
  }
}

export const getTeaching = (id: string) =>
  // Fiche détaillée : liens signés (6 h), cache court
  serverGet<Teaching>(`catalog/teachings/${encodeURIComponent(id)}`, 60);

/** Paramètres de liste ; `language` filtre la langue du contenu, `lang` force la langue de l'interface. */
export const getTeachings = (p: Record<string, string | number | undefined> = {}) =>
  serverGet<Page<Teaching>>(`catalog/teachings${qs(p)}`);

export const getRankings = (type: RankingType, days = 7, limit = 20, extra: Record<string, string | undefined> = {}) =>
  serverGet<Rankings>(`catalog/rankings${qs({ type, days, limit, ...extra })}`);

/** Pages parcourues au plus pour trouver les courts messages (100 par page, plafond de l'API). */
const SHORTS_SCAN_PAGES = 5;

/**
 * Courts messages (< 10 min). L'API n'ayant pas de filtre de durée, on parcourt le catalogue
 * (500 messages au plus, pages mises en cache) et on filtre ici. `complete` : tout le catalogue a été vu,
 * donc `items.length` est le total exact. Avec `seed` : ordre aléatoire stable (mélange local), sinon les plus récents.
 */
export async function getShortTeachings(seed?: string): Promise<{ items: Teaching[]; complete: boolean } | null> {
  // Pages sans graine (mises en cache) : le mélange se fait ici, sans multiplier les appels à l'API
  const first = await getTeachings({ page: 1, limit: 100 });
  if (!first) return null;
  const pages = Math.min(SHORTS_SCAN_PAGES, Math.ceil(first.total / 100));
  const rest = await Promise.all(Array.from({ length: Math.max(0, pages - 1) }, (_, i) => getTeachings({ page: i + 2, limit: 100 })));
  const seen = new Set<string>();
  const items: Teaching[] = [];
  for (const t of [first, ...rest].flatMap((p) => p?.items ?? [])) {
    if (seen.has(t.id) || !isShortTeaching(t)) continue;
    seen.add(t.id);
    items.push(t);
  }
  return { items: seed ? dailyShuffle(items, seed) : items, complete: first.total <= pages * 100 && rest.every(Boolean) };
}

export const getFeatured = () => serverGet<Featured>("catalog/featured");

export const getPreachers = (p: Record<string, string | number | undefined> = {}) =>
  serverGet<Page<PreacherCard>>(`catalog/preachers${qs(p)}`);

export const getPreacher = (id: string) => serverGet<PreacherDetail>(`catalog/preachers/${encodeURIComponent(id)}`);

export const getIntercessors = (p: Record<string, string | number | undefined> = {}) =>
  serverGet<{ items: import("./intercession").PublicIntercessor[]; total: number; page: number; limit: number }>(`intercessors${qs(p)}`, 300);

export const getIntercessor = (id: string) => serverGet<import("./intercession").PublicIntercessorDetail>(`intercessors/${encodeURIComponent(id)}`, 300);

/** Serviteurs de Dieu : types actifs (avec `nonEmpty`, seulement ceux qui ont des profils validés), annuaire, page publique. */
export const getServantTypes = (opts: { nonEmpty?: boolean } = {}) =>
  serverGet<import("./servants").ServantType[]>(`servant-types${opts.nonEmpty ? "?nonEmpty=true" : ""}`, 300);

export const getServants = (p: Record<string, string | number | undefined> = {}) =>
  serverGet<import("./servants").ServantPage>(`servants${qs(p)}`, 300);

export const getServant = (slug: string) => serverGet<import("./servants").ServantDetail>(`servants/${encodeURIComponent(slug)}`, 300);

export const getOrganizations = (p: Record<string, string | number | undefined> = {}) =>
  serverGet<Page<OrganizationCard>>(`catalog/organizations${qs(p)}`);

export const getOrganization = (slug: string) =>
  serverGet<OrganizationDetail>(`catalog/organizations/${encodeURIComponent(slug)}`);

/** Boutique publique : produits d'un ministère (cartes), fiche d'un produit, produits liés à un message. */
export const getShopProducts = (slug: string, p: Record<string, string | number | undefined> = {}) =>
  serverGet<ShopProductPage>(`shop/organizations/${encodeURIComponent(slug)}/products${qs(p)}`, 60);
export const getShopProduct = (id: string) => serverGet<ShopProduct>(`shop/products/${encodeURIComponent(id)}`, 60);
export const getTeachingProducts = (id: string) =>
  serverGet<{ items: ShopProductCard[] }>(`shop/teachings/${encodeURIComponent(id)}/products`, 60);

export const getSeries = (id: string) => serverGet<SeriesDetail>(`catalog/series/${encodeURIComponent(id)}`);

/**
 * Thèmes actifs. `nonEmpty` : seulement ceux qui ont au moins un message publié et visible
 * (Explorer, accueil) ; sans, tous (page d'un thème ouverte par lien).
 */
export const getThemes = (opts: { nonEmpty?: boolean } = {}) =>
  serverGet<Theme[]>(`catalog/themes${opts.nonEmpty ? "?nonEmpty=true" : ""}`, 600).then((list) =>
    list && opts.nonEmpty ? list.filter((t) => (t.teachingCount ?? 1) > 0) : list,
  );

export const getCountries = () => serverGet<Country[]>("countries", 3600);

export const getComments = (id: string) =>
  serverGet<CommentsPage>(`catalog/teachings/${encodeURIComponent(id)}/comments?sort=top`, 30);

// ── Impact des messages et témoignages (publics, relus par l'église) ──
export const getImpact = (id: string) => serverGet<ImpactSummary>(`teachings/${encodeURIComponent(id)}/impact`, 60);

export const getTestimonies = (id: string, limit = 6) =>
  serverGet<TestimonyPage>(`teachings/${encodeURIComponent(id)}/testimonies${qs({ limit })}`, 60);

export const getFeaturedTestimonies = (limit = 10) => serverGet<{ items: TestimonyPage["items"] }>(`testimonies/featured${qs({ limit })}`);

/** « Pour ce que vous vivez » : seulement les besoins qui ont au moins un message (filtre de l'API, repris ici). */
export const getNeeds = () =>
  serverGet<{ items: Need[] }>("catalog/needs?nonEmpty=true", 600).then((r) => (r ? { items: nonEmptyNeeds(r.items ?? []) } : r));

export const getCharter = () => serverGet<{ text: string }>("testimonies/charter", 3600);

// ── Lives (cache court : le temps réel complète côté navigateur) ──
export const LIVE_REVALIDATE = 30;

/** `revalidate` : l'accueil garde son cache de 2 min (la rangée « En direct » se recharge côté navigateur). */
export const getLives = (status?: "LIVE" | "SCHEDULED", revalidate: number = LIVE_REVALIDATE) =>
  serverGet<{ items: LivePublic[] }>(`lives${qs({ status })}`, revalidate);

export const getLive = (id: string) => serverGet<LivePublic>(`lives/${encodeURIComponent(id)}`, LIVE_REVALIDATE);

export const getOrganizationLives = (orgId: string) =>
  serverGet<{ items: LivePublic[] }>(`organizations/${encodeURIComponent(orgId)}/lives`, LIVE_REVALIDATE);

/** Identifiant valide pour les routes /catalog/…/:id (évite un appel inutile). */
export function isUuid(s: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(s);
}
