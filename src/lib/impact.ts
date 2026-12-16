/**
 * Impact des enseignements (« Ce message m'a aidé ») : types du contrat de l'API, libellés,
 * validation du formulaire. Les libellés viennent de l'espace de messages « Impact » : les
 * fonctions reçoivent un traducteur `t` limité à cet espace (et la langue pour les nombres).
 * Petites fonctions pures (testées). Le but : mettre en avant ce qu'un message a fait dans une
 * vie plutôt que sa popularité.
 */
import type { IconName } from "@/components/Icon";
import type { Locale } from "@/i18n/config";
import type { Translate } from "@/i18n/runtime";
import { ApiError, messageOf } from "./errors";
import { formatCount } from "./format";
import type { MediaFormat, TestimonyFormat, TestimonyMedia } from "./testimony";
import type { Teaching } from "./types";

export const IMPACT_REASONS = ["CONSOLED", "STRENGTHENED", "FREED", "MOVED_FORWARD", "ANSWERED"] as const;
export type ImpactReason = (typeof IMPACT_REASONS)[number];

export const MIN_REASONS = 1;
export const MAX_REASONS = 3;
export const TESTIMONY_MIN = 20;
export const TESTIMONY_MAX = 500;

export type TestimonyStatus = "PENDING" | "APPROVED" | "REJECTED";

export interface ImpactResult {
  helped: true;
  helpedCount: number;
  testimony: { id: string; status: TestimonyStatus } | null;
}

export interface ImpactRemoved {
  helped: false;
  helpedCount: number;
}

export interface MyTestimony {
  id: string;
  text: string;
  status: TestimonyStatus;
  anonymous: boolean;
  rejectionReason?: string | null;
  /** Publié puis retiré de l'affichage (signalements ou modération) — champ de l'API réelle */
  hidden?: boolean;
  /** TEXT (écrit), VOICE ou VIDEO (absent : API plus ancienne, donc écrit) */
  format?: TestimonyFormat;
  media?: TestimonyMedia | null;
}

export interface ImpactSummary {
  helpedCount: number;
  reasons: Partial<Record<ImpactReason, number>>;
  mine: { reasons: ImpactReason[]; testimony: MyTestimony | null } | null;
}

export interface TestimonyPublic {
  id: string;
  text: string;
  reasons: ImpactReason[];
  author: { displayName: string | null } | null;
  createdAt: string;
  teaching: Teaching;
  /** Absent : API plus ancienne, donc témoignage écrit */
  format?: TestimonyFormat;
  /** Note vocale ou vidéo (lien temporaire) ; null pour un témoignage écrit */
  media?: TestimonyMedia | null;
  /** Série ou podcast auquel le témoignage est rattaché (teaching = l'épisode) */
  series?: { id: string; title: string } | null;
}

export interface TestimonyPage {
  items: TestimonyPublic[];
  nextCursor: string | null;
}

export interface Need {
  slug: string;
  label: string;
  shortLabel?: string | null;
  icon?: string | null;
  themeSlug: string;
  themeName?: string | null;
  /** Messages publiés et visibles du thème lié (absent : ancienne API, nombre inconnu) */
  teachingCount?: number | null;
}

/** Besoins qui ont au moins un message (nombre inconnu : gardé) ; libellé et thème requis. */
export function nonEmptyNeeds(needs: readonly Need[]): Need[] {
  return needs.filter((n) => !!n.label && !!n.themeSlug && (n.teachingCount ?? 1) > 0);
}

/** Libellé court d'un onglet de besoin (« Deuil »), sinon le libellé complet. */
export function needTabLabel(n: Need): string {
  return n.shortLabel?.trim() || n.label;
}

export interface ImpactDraft {
  reasons: ImpactReason[];
  testimony: string;
  anonymous: boolean;
  /** Format du témoignage (écrit par défaut) */
  format?: TestimonyFormat;
  /** Voix ou vidéo : fichier déjà envoyé (POST /testimonies/media) */
  mediaId?: string | null;
  /** Voix ou vidéo : case « Ma voix / mon visage pourra être vu(e)… » cochée */
  consent?: boolean;
  /** « J'étais présent au culte » : débloque sans les 80 % */
  attended?: boolean;
  /** Voix ou vidéo déjà envoyée et inchangée : on ne renvoie pas le témoignage */
  keepMedia?: boolean;
}

export interface ImpactBody {
  reasons: ImpactReason[];
  testimony?: string | null;
  anonymous?: boolean;
  format?: TestimonyFormat;
  mediaId?: string;
  consentMedia?: boolean;
  attendedService?: boolean;
}

/**
 * Corps de POST /teachings/:id/impact. Témoignage écrit vide : `null`, car l'API réelle
 * (eclasify-back) retire alors un témoignage existant ; absent, elle le conserverait. Voix et
 * vidéo : `format`, `mediaId` et `consentMedia`, jamais `anonymous` (l'API le refuse).
 */
export function impactPayload(d: ImpactDraft): ImpactBody {
  const attended = d.attended ? { attendedService: true } : {};
  if (d.keepMedia) return { reasons: d.reasons };
  if (d.format && d.format !== "TEXT" && d.mediaId) {
    const caption = d.testimony.trim();
    return { reasons: d.reasons, format: d.format, mediaId: d.mediaId, consentMedia: d.consent === true, ...(caption ? { testimony: caption } : {}), ...attended };
  }
  const text = d.testimony.trim();
  return text ? { reasons: d.reasons, testimony: text, anonymous: d.anonymous, ...attended } : { reasons: d.reasons, testimony: null };
}

/** Message d'aide si le formulaire n'est pas encore prêt, sinon null. */
export function draftProblem(d: ImpactDraft, t: Translate): string | null {
  if (d.reasons.length < MIN_REASONS) return t("problemMinReasons");
  if (d.reasons.length > MAX_REASONS) return t("problemMaxReasons", { max: MAX_REASONS });
  const n = d.testimony.trim().length;
  if (n > 0 && n < TESTIMONY_MIN) return t("problemTooShort", { count: TESTIMONY_MIN - n });
  if (n > TESTIMONY_MAX) return t("problemTooLong", { max: TESTIMONY_MAX });
  return null;
}

/** Ajoute ou retire une raison (3 au plus : la sélection reste inchangée au-delà). */
export function toggleReason(list: ImpactReason[], r: ImpactReason): ImpactReason[] {
  if (list.includes(r)) return list.filter((x) => x !== r);
  if (list.length >= MAX_REASONS) return list;
  return [...list, r];
}

/** Nom accessible du bouton : « Ce message m'a aidé, 14 personnes ». */
export function helpedLabel(n: number | null | undefined, t: Translate, locale: Locale = "fr"): string {
  const v = Math.max(0, Math.floor(n ?? 0));
  return v > 0 ? t("helpedWithCount", { count: v, n: formatCount(v, locale) }) : t("helped");
}

/** Titre de la section : « Ce message a aidé 14 personnes ». */
export function helpedTitle(n: number, t: Translate, locale: Locale = "fr"): string {
  return t("helpedTitle", { count: n, n: formatCount(n, locale) });
}

/** Pastilles de répartition, triées par nombre décroissant (raisons à 0 omises). */
export function reasonBreakdown(
  reasons: Partial<Record<string, number>> | null | undefined,
  t: Translate,
  locale: Locale = "fr",
): { reason: ImpactReason; count: number; text: string }[] {
  return IMPACT_REASONS.map((reason) => ({ reason, count: Math.max(0, Math.floor(reasons?.[reason] ?? 0)) }))
    .filter((x) => x.count > 0)
    .sort((a, b) => b.count - a.count)
    .map(({ reason, count }) => ({ reason, count, text: t(`reasonCounts.${reason}`, { count, n: formatCount(count, locale) }) }));
}

/** « Consolé · Fortifié » (raisons inconnues ignorées). */
export function reasonsShort(reasons: readonly string[] | null | undefined, t: Translate): string {
  return (reasons ?? [])
    .filter((r): r is ImpactReason => (IMPACT_REASONS as readonly string[]).includes(r))
    .map((r) => t(`reasonShort.${r}`))
    .join(" · ");
}

/** Prénom affiché, ou « Un fidèle » (témoignage anonyme). */
export function authorName(x: Pick<TestimonyPublic, "author">, t: Translate): string {
  const n = x.author?.displayName?.trim();
  return n ? n : t("anonymous");
}

/** Statut de mon témoignage, en mots doux. */
export function statusText(x: Pick<MyTestimony, "status" | "rejectionReason" | "hidden">, t: Translate): { title: string; detail: string } {
  if (x.status === "APPROVED" && x.hidden) return { title: t("status.hiddenTitle"), detail: t("status.hiddenDetail") };
  if (x.status === "APPROVED") return { title: t("status.approvedTitle"), detail: t("status.approvedDetail") };
  if (x.status === "REJECTED") {
    const why = x.rejectionReason?.trim();
    return { title: t("status.rejectedTitle"), detail: why ? t("status.rejectedDetailWhy", { why }) : t("status.rejectedDetail") };
  }
  return { title: t("status.pendingTitle"), detail: t("status.pendingDetail") };
}

/** Message de remerciement après l'envoi (sous le titre « Merci ! »). */
export function thanksMessage(r: Pick<ImpactResult, "testimony">, t: Translate): string {
  return r.testimony ? t("thanksWithTestimony") : t("thanksNoTestimony");
}

/** Erreurs de l'impact : 401, 403 (équipe de l'église), 429, sinon message rassurant habituel. */
export function impactErrorMessage(err: unknown, t: Translate): string {
  if (err instanceof ApiError) {
    if (err.status === 401) return t("login");
    if (err.status === 403) return t("staff");
    if (err.status === 429) return t("rate");
  }
  return messageOf(err);
}

/** Charte affichée si l'API ne répond pas. */
export const charterFallback = (t: Translate) => t("charter");

/** Icônes des besoins (/catalog/needs) vers les icônes du site, repli générique. */
const NEED_ICONS: Record<string, IconName> = {
  heart: "heart",
  cloud: "cloud",
  // Noms renvoyés par l'API (/catalog/needs)
  grief: "heart",
  anxiety: "cloud",
  family: "users",
  finance: "wallet",
  healing: "pill",
  doubt: "help",
  forgiveness: "handHeart",
  "new-believer": "seed",
  youth: "sparkles",
  users: "users",
  wallet: "wallet",
  pill: "pill",
  help: "help",
  hand: "handHeart",
  sprout: "seed",
  sparkles: "sparkles",
  home: "home",
  sun: "sun",
  flame: "flame",
  book: "library",
  mic: "mic",
};

export function needIcon(icon: string | null | undefined): IconName {
  return NEED_ICONS[(icon ?? "").trim().toLowerCase()] ?? "sparkles";
}

/** Graine du jour (UTC) : « 2026-12-15 ». */
export function dayKey(now: Date): string {
  return now.toISOString().slice(0, 10);
}

/** Petit générateur pseudo-aléatoire déterministe (mulberry32) à partir d'un texte. */
function rng(seed: string): () => number {
  let h = 1779033703 ^ seed.length;
  for (let i = 0; i < seed.length; i++) {
    h = Math.imul(h ^ seed.charCodeAt(i), 3432918353);
    h = (h << 13) | (h >>> 19);
  }
  let a = h >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Mélange stable pour une graine donnée (graine de visite, voir lib/visit-seed.ts) : indépendant
 * de la taille ou de la popularité, même ordre tant que la graine est la même.
 */
export function dailyShuffle<T>(items: readonly T[], seed: string): T[] {
  const out = [...items];
  const rand = rng(seed);
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

function shiftReasons(reasons: ImpactSummary["reasons"], remove: readonly ImpactReason[], add: readonly ImpactReason[]): ImpactSummary["reasons"] {
  const out: ImpactSummary["reasons"] = { ...reasons };
  for (const r of remove) out[r] = Math.max(0, (out[r] ?? 0) - 1);
  for (const r of add) out[r] = (out[r] ?? 0) + 1;
  return out;
}

/** Résumé mis à jour après l'envoi (compteur de l'API, répartition et témoignage personnels). */
export function applySaved(s: ImpactSummary, r: ImpactResult, d: ImpactDraft): ImpactSummary {
  const p = impactPayload(d);
  const isMedia = !!p.mediaId;
  // Voix ou vidéo inchangée : le témoignage existant reste tel quel
  const kept = d.keepMedia ? (s.mine?.testimony ?? null) : null;
  return {
    helpedCount: r.helpedCount,
    reasons: shiftReasons(s.reasons, s.mine?.reasons ?? [], d.reasons),
    mine: {
      reasons: d.reasons,
      testimony:
        kept ??
        (r.testimony && (p.testimony || isMedia)
          ? {
              id: r.testimony.id,
              status: r.testimony.status,
              text: p.testimony ?? "",
              anonymous: isMedia ? false : !!p.anonymous,
              rejectionReason: null,
              format: isMedia ? p.format : "TEXT",
              media: isMedia ? { id: p.mediaId!, format: p.format as MediaFormat, status: "PROCESSING", durationSec: null, url: null } : null,
            }
          : null),
    },
  };
}

/** Résumé mis à jour après le retrait. */
export function applyRemoved(s: ImpactSummary, r: ImpactRemoved): ImpactSummary {
  return { helpedCount: r.helpedCount, reasons: shiftReasons(s.reasons, s.mine?.reasons ?? [], []), mine: null };
}
