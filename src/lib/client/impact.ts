"use client";
/**
 * Impact d'un message côté navigateur : appels à l'API (via le relais du BFF) et petit magasin
 * partagé par le bouton « Ce message m'a aidé » et la section des témoignages d'une même page.
 */
import { createContext, useContext } from "react";
import type { ImpactDraft, ImpactRemoved, ImpactResult, ImpactSummary, TestimonyPage } from "../impact";
import { impactPayload } from "../impact";
import type { TestimonyFormat } from "../testimony";
import { api } from "./session";

export const fetchImpact = (teachingId: string, signal?: AbortSignal) => api<ImpactSummary>(`teachings/${teachingId}/impact`, { signal });

export const sendImpact = (teachingId: string, draft: ImpactDraft) =>
  api<ImpactResult>(`teachings/${teachingId}/impact`, { method: "POST", body: impactPayload(draft), auth: true });

export const removeImpact = (teachingId: string) => api<ImpactRemoved>(`teachings/${teachingId}/impact`, { method: "DELETE", auth: true });

export const fetchTestimonies = (teachingId: string, cursor: string | null, limit = 6) =>
  api<TestimonyPage>(`teachings/${teachingId}/testimonies?${new URLSearchParams({ limit: String(limit), ...(cursor ? { cursor } : {}) }).toString()}`);

export const reportTestimony = (id: string, reason?: string) =>
  api<{ reported: true }>(`testimonies/${id}/report`, { method: "POST", body: reason ? { reason } : {}, auth: true });

export const fetchCharter = () => api<{ text: string }>("testimonies/charter");

/** État d'impact partagé sur la page d'un message (bouton + section). */
export interface ImpactStore {
  teachingId: string;
  summary: ImpactSummary;
  setSummary: (next: ImpactSummary | ((s: ImpactSummary) => ImpactSummary)) => void;
  /** Ouvre la feuille « Qu'est-ce que ce message a fait pour vous ? » (format du témoignage au choix) */
  openSheet: (format?: TestimonyFormat) => void;
}

export const ImpactContext = createContext<ImpactStore | null>(null);

export function useImpact(): ImpactStore | null {
  return useContext(ImpactContext);
}
