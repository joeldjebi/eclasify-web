"use client";
/** Intercesseurs côté navigateur : appels via le relais du BFF (liste blanche : voir lib/bff/core.ts). */
import type { Commitment, CommitForm, IntercessorProfile, ProfileForm, Subject } from "../intercession";
import { commitPayload, commitUpdatePayload, profileCreatePayload, profileUpdatePayload } from "../intercession";
import type { Paged } from "../prayer";
import { api } from "./session";

export const fetchMyIntercessor = () => api<IntercessorProfile>("me/intercessor", { auth: true });
export const applyIntercessor = (f: ProfileForm) => api<IntercessorProfile>("me/intercessor", { method: "POST", body: profileCreatePayload(f), auth: true });
export const updateIntercessor = (f: ProfileForm) => api<IntercessorProfile>("me/intercessor", { method: "PATCH", body: profileUpdatePayload(f), auth: true });

export const fetchSubjects = (need: string, cursor: string | null) =>
  api<Paged<Subject>>(`intercession/requests?${new URLSearchParams({ limit: "10", ...(need ? { need } : {}), ...(cursor ? { cursor } : {}) }).toString()}`, { auth: true });

export const commitToSubject = (id: string, f: CommitForm) => api<Commitment>(`intercession/requests/${id}/commit`, { method: "POST", body: commitPayload(f), auth: true });
export const fetchCommitments = () => api<{ items: Commitment[] }>("intercession/commitments", { auth: true });
export const updateCommitment = (id: string, f: CommitForm) => api<Commitment>(`intercession/commitments/${id}`, { method: "PATCH", body: commitUpdatePayload(f), auth: true });
export const withdrawCommitment = (id: string) => api<{ withdrawn: true }>(`intercession/commitments/${id}`, { method: "DELETE", auth: true });
export const checkInCommitment = (id: string, time?: string) => api<Commitment>(`intercession/commitments/${id}/check-in`, { method: "POST", body: time ? { time } : {}, auth: true });

export const reportIntercessor = (id: string, reason: string) => api<{ reported: true }>(`intercessors/${id}/report`, { method: "POST", body: { reason }, auth: true });
