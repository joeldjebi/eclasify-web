/**
 * Règles de la semence (montants, référence), partagées et testées. Textes : espace de messages
 * « Seed » (traducteur fourni par l'appelant, ou clés traduites par SeedFlow).
 */
import type { Locale } from "@/i18n/config";
import type { Translate } from "@/i18n/runtime";
import { formatAmount } from "./format";
import type { LivePublic } from "./lives";
import type { CreatedChannelFields, QuoteChannelFields } from "./payment";
import type { Country, Teaching } from "./types";

export function amountBounds(c: Pick<Country, "minAmount" | "maxAmount"> | null | undefined) {
  return { min: Number(c?.minAmount ?? 100) || 100, max: Number(c?.maxAmount ?? 1_000_000) || 1_000_000 };
}

/** Message doux si le montant n'est pas accepté, sinon null. */
export function amountProblem(
  amount: number,
  c: Pick<Country, "minAmount" | "maxAmount"> | null | undefined,
  t: Translate,
  symbol = "FCFA",
  locale: Locale = "fr",
): string | null {
  const { min, max } = amountBounds(c);
  if (!Number.isFinite(amount) || amount <= 0) return t("chooseAmount");
  if (amount < min) return t("min", { amount: formatAmount(min, symbol, locale) });
  if (amount > max) return t("max", { amount: formatAmount(max, symbol, locale) });
  if (!Number.isInteger(amount)) return t("noCents");
  return null;
}

/** Ce pour quoi le fidèle sème : un message ou un live (même parcours, même église bénéficiaire). */
export interface SeedTarget {
  /** Branche de l'église bénéficiaire : sert au devis des frais de service (facultatif : sans lui, pas de devis) */
  branchId?: string | null;
  /** Cible envoyée à l'API : un message ou un live (l'église bénéficiaire est déduite côté serveur) */
  payload: { teachingId: string } | { liveId: string };
  title: string;
  orgName: string;
  coverUrl: string | null;
  /** Clé « Seed » : « Semer pour ce message », « Semer pendant ce live »… */
  kicker: "kickerTeaching" | "kickerLiveNow" | "kickerLive";
  backHref: string;
  /** Clé « Seed » du lien de retour */
  backLabel: "backTeaching" | "backLiveNow" | "backLive";
}

export function teachingSeedTarget(t: Teaching): SeedTarget {
  return {
    payload: { teachingId: t.id },
    branchId: t.branch.id,
    title: t.title,
    orgName: t.branch.organization.name,
    coverUrl: t.coverUrl ?? null,
    kicker: "kickerTeaching",
    backHref: `/t/${t.id}`,
    backLabel: "backTeaching",
  };
}

export function liveSeedTarget(l: LivePublic): SeedTarget {
  return {
    payload: { liveId: l.id },
    branchId: l.branch?.id ?? null,
    title: l.title,
    orgName: l.org.name,
    coverUrl: l.org.logoUrl,
    kicker: l.status === "LIVE" ? "kickerLiveNow" : "kickerLive",
    backHref: `/live/${l.id}`,
    backLabel: l.status === "LIVE" ? "backLiveNow" : "backLive",
  };
}

/** Qui supporte les frais de service : le fidèle (PAYER, défaut) ou l'église (ORGANIZATION). */
export type FeeBearer = "PAYER" | "ORGANIZATION";

/** Devis public : GET /seeds/quote */
export interface SeedQuote extends QuoteChannelFields {
  type: string;
  price: number;
  serviceFee: number;
  serviceFeeRate: number;
  total: number;
  net: number;
  feeBearer: FeeBearer;
  /** true : le fidèle paie les frais de l'opérateur sur la page de paiement, aucun frais de service (absent : false) */
  providerFeesPaidByPayer?: boolean;
  currency: string;
  currencySymbol: string;
  currencyDecimals: number;
}

/** Montant réellement payé par le fidèle (anciens paiements : le prix). */
export function seedPaid(x: Pick<SeedView, "amount" | "total">): number {
  return x.total ?? x.amount;
}

/** Semence telle que l'API la renvoie (POST /seeds, GET /seeds/:id, GET /me/seeds). */
export interface SeedView extends CreatedChannelFields {
  id: string;
  reference: string;
  status: "INITIATED" | "PENDING" | "SUCCEEDED" | "FAILED" | "EXPIRED" | "REFUNDED";
  /** Le PRIX de la semence (hors frais de service) */
  amount: number;
  price?: number;
  serviceFee?: number;
  serviceFeeRate?: number | null;
  /** Montant réellement payé (prix + frais si le fidèle les supporte). Absent sur une API plus ancienne. */
  total?: number;
  netAmount?: number;
  feeBearer?: FeeBearer | null;
  currencySymbol: string;
  message: string | null;
  createdAt: string;
  paidAt: string | null;
  paymentUrl: string | null;
  target: { type: "TEACHING" | "LIVE" | "ORGANIZATION"; id: string; title: string };
  organization: { id: string; name: string };
  receipt: { number: string; issuedAt: string; amount: number; price?: number; serviceFee?: number; currencySymbol: string; organization: string; target: string } | null;
}

export type SeedOutcome = "pending" | "success" | "failed";

/** Ce que le fidèle voit : en attente, réussi, ou échoué (échec, annulation, expiration). */
export function seedOutcome(status: SeedView["status"]): SeedOutcome {
  if (status === "SUCCEEDED") return "success";
  if (status === "PENDING" || status === "INITIATED") return "pending";
  return "failed";
}

/** Délai entre deux interrogations du statut, puis arrêt après ~3 minutes d'attente. */
export const SEED_POLL_MS = 3000;
export const SEED_POLL_MAX = 60;

/** Mois en cours (fuseau de l'appareil) : début inclus et début du mois suivant, en ISO 8601 (UTC). */
export function currentMonthRange(now: Date = new Date()): { from: string; to: string } {
  return {
    from: new Date(now.getFullYear(), now.getMonth(), 1).toISOString(),
    to: new Date(now.getFullYear(), now.getMonth() + 1, 1).toISOString(),
  };
}

/** Semences réussies du mois en cours seulement (le serveur filtre déjà ; garde-fou côté appareil). */
export function seedsOfMonth<T extends Pick<SeedView, "createdAt" | "paidAt">>(items: T[], now: Date = new Date()): T[] {
  const { from, to } = currentMonthRange(now);
  const lo = Date.parse(from);
  const hi = Date.parse(to);
  return items.filter((x) => {
    const at = Date.parse(x.paidAt ?? x.createdAt);
    return at >= lo && at < hi;
  });
}

/** Solde du mois : somme des semences réussies (une seule devise suffit : le FCFA). */
export function seedsTotal(items: Pick<SeedView, "status" | "amount" | "total">[]): number {
  return items.filter((x) => x.status === "SUCCEEDED").reduce((sum, x) => sum + seedPaid(x), 0);
}
