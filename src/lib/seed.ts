/** Règles de la semence (montants, référence), partagées et testées. */
import type { Country, PaymentMethod } from "./types";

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
export function amountProblem(amount: number, c: Pick<Country, "minAmount" | "maxAmount"> | null | undefined, symbol = "FCFA"): string | null {
  const { min, max } = amountBounds(c);
  if (!Number.isFinite(amount) || amount <= 0) return "Choisissez un montant.";
  if (amount < min) return `Le montant minimum est de ${min.toLocaleString("fr-FR")} ${symbol}.`;
  if (amount > max) return `Le montant maximum est de ${max.toLocaleString("fr-FR")} ${symbol}.`;
  if (!Number.isInteger(amount)) return "Saisissez un montant sans centimes.";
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
