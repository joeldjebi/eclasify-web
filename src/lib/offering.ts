/**
 * Offrandes directes aux intercesseurs, portefeuille, identité et retraits : types du contrat de l'API
 * (eclasify-back/docs/intercesseurs.md, étape 3) et règles pures (testées).
 */
import type { CreatedChannelFields, QuoteChannelFields } from "./payment";

export type OfferingStatus = "INITIATED" | "PENDING" | "SUCCEEDED" | "FAILED" | "EXPIRED" | "REFUNDED";

export interface Offering extends CreatedChannelFields {
  id: string;
  reference: string;
  status: OfferingStatus;
  amount: number;
  serviceFee: number;
  serviceFeeRate: number;
  total: number;
  feeBearer: "PAYER";
  providerFeesPaidByPayer: boolean;
  currencyCode: string;
  currencySymbol: string;
  message: string | null;
  anonymous: boolean;
  createdAt: string;
  paidAt: string | null;
  expiresAt: string | null;
  receiptNumber: string | null;
  paymentUrl: string | null;
  intercessor: { id: string; displayName: string; photoUrl: string | null };
  prayerRequestId: string | null;
}

export interface OfferingQuote extends QuoteChannelFields {
  intercessorId: string;
  price: number;
  serviceFee: number;
  serviceFeeRate: number;
  total: number;
  net: number;
  feeBearer: "PAYER";
  providerFeesPaidByPayer: boolean;
  minAmount: number;
  maxAmount: number;
  currency: string;
  currencySymbol: string;
  currencyDecimals: number;
}

export const OFFERING_MESSAGE_MAX = 280;
export const OFFERING_SUGGESTED = [500, 1000, 2000, 5000];

export function offeringOutcome(status: OfferingStatus): "pending" | "success" | "failed" {
  if (status === "SUCCEEDED") return "success";
  if (status === "FAILED" || status === "EXPIRED" || status === "REFUNDED") return "failed";
  return "pending";
}

/** Message doux si le montant est refusé (clé), sinon null ; les bornes viennent du devis une fois connu. */
export function offeringAmountProblem(amount: number, bounds?: { min: number; max: number } | null): "choose" | "noCents" | "min" | "max" | null {
  if (!Number.isFinite(amount) || amount <= 0) return "choose";
  if (!Number.isInteger(amount)) return "noCents";
  if (bounds && amount < bounds.min) return "min";
  if (bounds && amount > bounds.max) return "max";
  return null;
}

// ── Portefeuille ───────────────────────────────────────────────────────────────────────────────

export type KycStatus = "PENDING" | "VERIFIED" | "REJECTED";
export type WithdrawBlock = "NOT_VERIFIED" | "KYC_REQUIRED" | "KYC_PENDING" | "KYC_REJECTED";
export type WithdrawalStatus = "REQUESTED" | "APPROVED" | "PAID" | "REJECTED" | "FAILED" | "CANCELLED";

export interface ReceivedOffering {
  id: string;
  amount: number;
  date: string;
  from: string;
  message: string | null;
  subject: { requestId: string | null; need: { slug: string; label: string } | null; removed: boolean };
}

export interface WithdrawalView {
  id: string;
  status: WithdrawalStatus;
  amount: number;
  feeRate: number;
  feeAmount: number;
  netAmount: number;
  operator: string;
  destination: string;
  reason: string | null;
  createdAt: string;
  paidAt: string | null;
}

export interface Wallet {
  currency: string;
  currencySymbol: string;
  currencyDecimals: number;
  balance: number;
  available: number;
  pending: number;
  totalReceived: number;
  minWithdrawalAmount: number;
  withdrawalFeeRate: number;
  kycStatus: KycStatus | null;
  kycNote: string | null;
  canWithdraw: boolean;
  withdrawBlock: WithdrawBlock | string | null;
  hasActiveWithdrawal: boolean;
  offerings: { items: ReceivedOffering[]; nextCursor: string | null };
  withdrawals: WithdrawalView[];
}

export interface Kyc {
  status: KycStatus | null;
  fullName?: string;
  idType?: string | null;
  idNumber?: string;
  hasSelfie?: boolean;
  note?: string | null;
  submittedAt?: string;
  reviewedAt?: string | null;
}

export interface WithdrawQuote {
  currency: string;
  currencySymbol: string;
  amount: number;
  feeRate: number;
  fee: number;
  net: number;
  available: number;
  minWithdrawalAmount: number;
  withdrawBlock: string | null;
}

export const SELFIE_MAX_BYTES = 5 * 1024 * 1024;

export interface KycForm {
  fullName: string;
  idType: string;
  idNumber: string;
  selfie: File | null;
}

export type KycError = "nameRequired" | "numberRequired" | "selfieRequired" | "selfieType" | "selfieSize";

export function validateKyc(f: KycForm): KycError | null {
  const name = f.fullName.trim();
  if (name.length < 3 || name.length > 120) return "nameRequired";
  const num = f.idNumber.trim();
  if (num.length < 4 || num.length > 60) return "numberRequired";
  if (!f.selfie) return "selfieRequired";
  if (!/^image\/(jpeg|png|webp)$/.test(f.selfie.type)) return "selfieType";
  if (f.selfie.size > SELFIE_MAX_BYTES) return "selfieSize";
  return null;
}

export function kycFormData(f: KycForm): FormData {
  const fd = new FormData();
  fd.append("fullName", f.fullName.trim());
  if (f.idType.trim()) fd.append("idType", f.idType.trim());
  fd.append("idNumber", f.idNumber.trim());
  if (f.selfie) fd.append("selfie", f.selfie);
  return fd;
}

export interface WithdrawForm {
  amount: string;
  phone: string;
  operator: string;
}

export type WithdrawError = "amount" | "min" | "max" | "phone" | "operator";

export const normalizePhone = (p: string) => p.replace(/[\s.-]/g, "");

export function validateWithdraw(f: WithdrawForm, wallet: Pick<Wallet, "available" | "minWithdrawalAmount">): WithdrawError | null {
  const amount = Number(f.amount);
  if (!Number.isInteger(amount) || amount <= 0) return "amount";
  if (amount < wallet.minWithdrawalAmount) return "min";
  if (amount > wallet.available) return "max";
  if (!/^\+\d{8,15}$/.test(normalizePhone(f.phone))) return "phone";
  if (f.operator.trim().length < 2) return "operator";
  return null;
}

export const withdrawPayload = (f: WithdrawForm) => ({ amount: Number(f.amount), phone: normalizePhone(f.phone), operator: f.operator.trim() });
