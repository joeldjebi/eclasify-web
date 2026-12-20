"use client";
/** Serviteurs de Dieu côté navigateur : appels via le relais du BFF (liste blanche : voir lib/bff/core.ts). */
import { kycFormData, type Kyc, type KycForm } from "../offering";
import type { MyServant, ServantEligibility, ServantForm } from "../servants";
import { servantCreatePayload, servantUpdatePayload } from "../servants";
import { api } from "./session";

export const fetchServantEligibility = () => api<ServantEligibility>("me/servant/eligibility", { auth: true });
export const fetchMyServant = () => api<MyServant>("me/servant", { auth: true });
export const applyServant = (f: ServantForm) => api<MyServant>("me/servant", { method: "POST", body: servantCreatePayload(f), auth: true });
export const updateServant = (f: ServantForm, current: MyServant) => api<MyServant>("me/servant", { method: "PATCH", body: servantUpdatePayload(f, current), auth: true });
export const requestServantReactivation = () => api<MyServant>("me/servant/reactivation", { method: "POST", auth: true });
export const fetchServantKyc = () => api<Kyc>("me/servant/kyc", { auth: true });
export const submitServantKyc = (f: KycForm) => api<Kyc>("me/servant/kyc", { method: "POST", body: kycFormData(f), auth: true });

export const followServant = (id: string) => api<{ following: boolean; followers: number }>(`servants/${id}/follow`, { method: "POST", auth: true });
export const unfollowServant = (id: string) => api<{ following: boolean; followers: number }>(`servants/${id}/follow`, { method: "DELETE", auth: true });
export const reportServant = (id: string, reason: string) => api<{ reported: true }>(`servants/${id}/report`, { method: "POST", body: { reason }, auth: true });
