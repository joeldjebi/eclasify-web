"use client";
/** Offrandes aux intercesseurs, portefeuille, identité et retraits côté navigateur (relais du BFF). */
import type { Kyc, KycForm, Offering, OfferingQuote, Wallet, WithdrawForm, WithdrawalView, WithdrawQuote } from "../offering";
import { kycFormData, withdrawPayload } from "../offering";
import type { Paged } from "../prayer";
import { api } from "./session";

export const fetchOfferingQuote = (requestId: string, intercessorId: string, amount: number, signal?: AbortSignal, channel?: string | null) =>
  api<OfferingQuote>(
    `me/prayer-requests/${requestId}/offering-quote?${new URLSearchParams({ intercessorId, amount: String(amount), ...(channel ? { channel } : {}) }).toString()}`,
    { auth: true, signal },
  );

export const createOffering = (requestId: string, body: { intercessorId: string; amount: number; message?: string; anonymous: boolean; channel?: string | null }) =>
  api<Offering>(`me/prayer-requests/${requestId}/offerings`, {
    method: "POST",
    auth: true,
    body: { intercessorId: body.intercessorId, amount: body.amount, anonymous: body.anonymous, ...(body.message?.trim() ? { message: body.message.trim() } : {}), ...(body.channel ? { channel: body.channel } : {}), client: "web" },
  });

export const fetchOffering = (id: string, signal?: AbortSignal) => api<Offering>(`me/offerings/${id}`, { auth: true, signal });
export const fetchMyOfferings = (cursor: string | null) =>
  api<Paged<Offering>>(`me/offerings?${new URLSearchParams({ limit: "20", ...(cursor ? { cursor } : {}) }).toString()}`, { auth: true });

export const fetchWallet = (cursor: string | null) => api<Wallet>(`me/intercessor/wallet${cursor ? `?cursor=${encodeURIComponent(cursor)}` : ""}`, { auth: true });
export const submitKyc = (f: KycForm) => api<Kyc>("me/intercessor/kyc", { method: "POST", body: kycFormData(f), auth: true });
export const fetchWithdrawQuote = (amount: number, signal?: AbortSignal) => api<WithdrawQuote>(`me/intercessor/withdrawals/quote?amount=${amount}`, { auth: true, signal });
export const requestWithdrawal = (f: WithdrawForm) => api<WithdrawalView>("me/intercessor/withdrawals", { method: "POST", body: withdrawPayload(f), auth: true });
export const cancelWithdrawal = (id: string) => api<unknown>(`me/intercessor/withdrawals/${id}`, { method: "DELETE", auth: true });
