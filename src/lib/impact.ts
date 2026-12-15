/**
 * Impact des enseignements (« Ce message m'a aidé ») : types du contrat de l'API, libellés,
 * validation du formulaire et petites fonctions pures (testées). Le but : mettre en avant ce
 * qu'un message a fait dans une vie plutôt que sa popularité.
 */
import type { IconName } from "@/components/Icon";
import { ApiError, messageOf } from "./errors";
import { formatCount } from "./format";
import type { Teaching } from "./types";

export const IMPACT_REASONS = ["CONSOLED", "STRENGTHENED", "FREED", "MOVED_FORWARD", "ANSWERED"] as const;
export type ImpactReason = (typeof IMPACT_REASONS)[number];

/** Libellé des pastilles du formulaire. */
export const REASON_LABELS: Record<ImpactReason, string> = {
  CONSOLED: "M'a consolé",
  STRENGTHENED: "M'a fortifié",
  FREED: "M'a libéré",
  MOVED_FORWARD: "M'a fait avancer",
  ANSWERED: "A répondu à ma question",
};

/** Répartition sous la prédication : « 12 consolés · 8 fortifiés ». */
const REASON_COUNTS: Record<ImpactReason, [string, string]> = {
  CONSOLED: ["consolé", "consolés"],
  STRENGTHENED: ["fortifié", "fortifiés"],
  FREED: ["libéré", "libérés"],
  MOVED_FORWARD: ["a avancé", "ont avancé"],
  ANSWERED: ["réponse trouvée", "réponses trouvées"],
};

/** Raisons courtes d'une carte témoignage : « Consolé · Fortifié ». */
const REASON_SHORT: Record<ImpactReason, string> = {
  CONSOLED: "Consolé",
  STRENGTHENED: "Fortifié",
  FREED: "Libéré",
  MOVED_FORWARD: "A avancé",
  ANSWERED: "Réponse trouvée",
};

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
}

/**
 * Corps de POST /teachings/:id/impact. Témoignage vide : `null`, car l'API réelle
 * (eclasify-back) retire alors un témoignage existant ; absent, elle le conserverait.
 */
export function impactPayload(d: ImpactDraft): { reasons: ImpactReason[]; testimony: string | null; anonymous?: boolean } {
  const text = d.testimony.trim();
  return text ? { reasons: d.reasons, testimony: text, anonymous: d.anonymous } : { reasons: d.reasons, testimony: null };
}

/** Message d'aide si le formulaire n'est pas encore prêt, sinon null. */
export function draftProblem(d: ImpactDraft): string | null {
  if (d.reasons.length < MIN_REASONS) return "Choisissez au moins une raison.";
  if (d.reasons.length > MAX_REASONS) return `Choisissez ${MAX_REASONS} raisons au plus.`;
  const n = d.testimony.trim().length;
  if (n > 0 && n < TESTIMONY_MIN) return `Encore ${TESTIMONY_MIN - n} caractère${TESTIMONY_MIN - n > 1 ? "s" : ""} pour partager votre témoignage, ou laissez la zone vide.`;
  if (n > TESTIMONY_MAX) return `${TESTIMONY_MAX} caractères au plus.`;
  return null;
}

/** Ajoute ou retire une raison (3 au plus : la sélection reste inchangée au-delà). */
export function toggleReason(list: ImpactReason[], r: ImpactReason): ImpactReason[] {
  if (list.includes(r)) return list.filter((x) => x !== r);
  if (list.length >= MAX_REASONS) return list;
  return [...list, r];
}

/** Nom accessible du bouton : « Ce message m'a aidé, 14 personnes ». */
export function helpedLabel(n: number | null | undefined): string {
  const v = Math.max(0, Math.floor(n ?? 0));
  return v > 0 ? `Ce message m'a aidé, ${formatCount(v)} personne${v > 1 ? "s" : ""}` : "Ce message m'a aidé";
}

/** Titre de la section : « Ce message a aidé 14 personnes ». */
export function helpedTitle(n: number): string {
  return `Ce message a aidé ${formatCount(n)} personne${n > 1 ? "s" : ""}`;
}

/** Pastilles de répartition, triées par nombre décroissant (raisons à 0 omises). */
export function reasonBreakdown(reasons: Partial<Record<string, number>> | null | undefined): { reason: ImpactReason; count: number; text: string }[] {
  return IMPACT_REASONS.map((reason) => ({ reason, count: Math.max(0, Math.floor(reasons?.[reason] ?? 0)) }))
    .filter((x) => x.count > 0)
    .sort((a, b) => b.count - a.count)
    .map(({ reason, count }) => ({ reason, count, text: `${formatCount(count)} ${REASON_COUNTS[reason][count > 1 ? 1 : 0]}` }));
}

/** « Consolé · Fortifié » (raisons inconnues ignorées). */
export function reasonsShort(reasons: readonly string[] | null | undefined): string {
  return (reasons ?? [])
    .filter((r): r is ImpactReason => (IMPACT_REASONS as readonly string[]).includes(r))
    .map((r) => REASON_SHORT[r])
    .join(" · ");
}

/** Prénom affiché, ou « Un fidèle » (témoignage anonyme). */
export function authorName(t: Pick<TestimonyPublic, "author">): string {
  const n = t.author?.displayName?.trim();
  return n ? n : "Un fidèle";
}

/** Statut de mon témoignage, en mots doux. */
export function statusText(t: Pick<MyTestimony, "status" | "rejectionReason" | "hidden">): { title: string; detail: string } {
  if (t.status === "APPROVED" && t.hidden)
    return { title: "Mis en retrait", detail: "Votre témoignage n'est plus affiché pour le moment. Vous pouvez le reformuler ou le retirer." };
  if (t.status === "APPROVED") return { title: "Publié", detail: "Votre témoignage est visible sous ce message. Merci de l'avoir partagé." };
  if (t.status === "REJECTED") {
    const why = t.rejectionReason?.trim();
    return {
      title: "Non retenu",
      detail: why ? `L'église ne l'a pas publié : ${why} Vous pouvez le reformuler.` : "L'église ne l'a pas publié cette fois. Vous pouvez le reformuler.",
    };
  }
  return { title: "En relecture", detail: "L'église relit votre témoignage avant de le publier." };
}

/** Message de remerciement après l'envoi. */
export function thanksMessage(r: Pick<ImpactResult, "testimony">): string {
  return r.testimony ? "Merci ! Votre témoignage sera relu par l'église avant d'être publié." : "Merci ! Votre retour encourage l'église et ceux qui écouteront ce message.";
}

export const STAFF_MESSAGE =
  "Vous faites partie de l'équipe de cette église : ce sont les fidèles qui disent ici ce que le message a fait pour eux. Merci pour votre service !";
export const RATE_MESSAGE = "Vous avez déjà beaucoup partagé aujourd'hui, merci ! Réessayez un peu plus tard.";
export const LOGIN_MESSAGE = "Connectez-vous pour dire ce que ce message a fait pour vous.";

/** Erreurs de l'impact : 401, 403 (équipe de l'église), 429, sinon message rassurant habituel. */
export function impactErrorMessage(err: unknown): string {
  if (err instanceof ApiError) {
    if (err.status === 401) return LOGIN_MESSAGE;
    if (err.status === 403) return STAFF_MESSAGE;
    if (err.status === 429) return RATE_MESSAGE;
  }
  return messageOf(err);
}

/** Charte affichée si l'API ne répond pas. */
export const CHARTER_FALLBACK = [
  "Les témoignages sont là pour encourager. Avant de publier, gardez en tête ces quelques repères :",
  "• Parlez de ce que le message a fait pour vous, avec vos mots, simplement.",
  "• Respectez la vie privée : pas de nom, de numéro ni de détail qui permettrait de reconnaître quelqu'un.",
  "• Pas de publicité, de lien, ni de propos blessants envers qui que ce soit.",
  "• L'église relit chaque témoignage avant de le publier ; elle peut ne pas le retenir et vous en dira la raison.",
  "• Vous pouvez publier anonymement : seul « Un fidèle » apparaîtra.",
  "• Vous gardez la main : modifiez ou retirez votre témoignage à tout moment.",
].join("\n");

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
 * Mélange stable dans la journée (« Découvrir une église ») : indépendant de la taille ou de la
 * popularité, le même pour tous les visiteurs d'un jour donné, différent le lendemain.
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
  return {
    helpedCount: r.helpedCount,
    reasons: shiftReasons(s.reasons, s.mine?.reasons ?? [], d.reasons),
    mine: {
      reasons: d.reasons,
      testimony: r.testimony && p.testimony ? { id: r.testimony.id, status: r.testimony.status, text: p.testimony, anonymous: !!p.anonymous, rejectionReason: null } : null,
    },
  };
}

/** Résumé mis à jour après le retrait. */
export function applyRemoved(s: ImpactSummary, r: ImpactRemoved): ImpactSummary {
  return { helpedCount: r.helpedCount, reasons: shiftReasons(s.reasons, s.mine?.reasons ?? [], []), mine: null };
}
