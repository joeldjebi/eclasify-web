/**
 * Règles de la semence (montants, référence), partagées et testées. Textes : espace de messages
 * « Seed » (traducteur fourni par l'appelant, ou clés traduites par SeedFlow).
 */
import type { Locale } from "@/i18n/config";
import type { Translate } from "@/i18n/runtime";
import { formatAmount } from "./format";
import type { LivePublic } from "./lives";
import type { Country, PaymentMethod, Teaching } from "./types";

const ORDER = ["ORANGE_MONEY", "MTN_MOMO", "MOOV_MONEY", "WAVE"];

/** Mobile money d'abord (ordre de l'app), carte bancaire en dernier. */
export function sortMethods(methods: PaymentMethod[]): PaymentMethod[] {
  const rank = (m: PaymentMethod) => (m.type === "CARD" ? 100 : ORDER.indexOf(m.code) + 1 || 50);
  return [...methods].sort((a, b) => rank(a) - rank(b));
}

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

/** Référence de démonstration lisible : ECL-XXXX-XXXX (sans caractères ambigus). */
export function demoReference(rand: () => number = Math.random): string {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const part = () => Array.from({ length: 4 }, () => chars[Math.floor(rand() * chars.length)]).join("");
  return `ECL-${part()}-${part()}`;
}

export const METHOD_COLORS: Record<string, string> = {
  ORANGE_MONEY: "#FF7900",
  MTN_MOMO: "#FFCC00",
  MOOV_MONEY: "#0066B3",
  WAVE: "#1DC8F2",
};

/** Ce pour quoi le fidèle sème : un message ou un live (même parcours, même église bénéficiaire). */
export interface SeedTarget {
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
    title: l.title,
    orgName: l.org.name,
    coverUrl: l.org.logoUrl,
    kicker: l.status === "LIVE" ? "kickerLiveNow" : "kickerLive",
    backHref: `/live/${l.id}`,
    backLabel: l.status === "LIVE" ? "backLiveNow" : "backLive",
  };
}
