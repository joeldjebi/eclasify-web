"use client";
/** Prière côté navigateur : appels à l'API via le relais du BFF (liste blanche : voir lib/bff/core.ts). */
import type { MyPrayer, Paged, PrayerChurch, PrayerCreated, PrayerLogPage, PrayerTestimony, WallPost } from "../prayer";
import { prayerPayload, testimonyPayload, type PrayerForm, type TestimonyForm } from "../prayer";
import { api } from "./session";

export const fetchChurches = () => api<{ items: PrayerChurch[] }>("me/prayer-requests/churches", { auth: true });

export const createPrayer = (form: PrayerForm) => api<PrayerCreated>("me/prayer-requests", { method: "POST", body: prayerPayload(form), auth: true });

export const fetchMyPrayers = (cursor: string | null) =>
  api<Paged<MyPrayer>>(`me/prayer-requests?${new URLSearchParams({ limit: "20", ...(cursor ? { cursor } : {}) }).toString()}`, { auth: true });

export const markPrayerAnswered = (id: string, testimony?: TestimonyForm) =>
  api<MyPrayer>(`me/prayer-requests/${id}/answered`, { method: "POST", body: testimony ? { testimony: testimonyPayload(testimony) } : {}, auth: true });
export const writeTestimony = (id: string, f: TestimonyForm, existing: boolean) =>
  api<PrayerTestimony>(`me/prayer-requests/${id}/testimony`, { method: existing ? "PATCH" : "POST", body: testimonyPayload(f), auth: true });
export const fetchPrayerLog = (id: string, before: string | null) =>
  api<PrayerLogPage>(`me/prayer-requests/${id}/prayer-log?${new URLSearchParams({ limit: "20", ...(before ? { before } : {}) }).toString()}`, { auth: true });
export const setPrayerNotifications = (id: string, notifyOnPrayer: boolean) =>
  api<MyPrayer>(`me/prayer-requests/${id}/notifications`, { method: "PATCH", body: { notifyOnPrayer }, auth: true });
export const deleteTestimony = (id: string) => api<{ deleted: true }>(`me/prayer-requests/${id}/testimony`, { method: "DELETE", auth: true });
export const reportTestimony = (id: string) => api<{ reported: true }>(`prayer-testimonies/${id}/report`, { method: "POST", body: {}, auth: true });
export const closePrayer = (id: string) => api<MyPrayer>(`me/prayer-requests/${id}/close`, { method: "POST", body: {}, auth: true });
export const fetchMyPrayer = (id: string) => api<MyPrayer>(`me/prayer-requests/${id}`, { auth: true });
export const deletePrayer = (id: string, confirm = false) =>
  api<{ deleted: true; blockedUntil?: string | null }>(`me/prayer-requests/${id}${confirm ? "?confirm=true" : ""}`, { method: "DELETE", auth: true });

export const fetchWall = (organizationId: string | undefined, cursor: string | null, limit = 12, scope?: "intercessors") =>
  api<Paged<WallPost>>(
    `prayer-wall?${new URLSearchParams({ limit: String(limit), ...(organizationId ? { organizationId } : scope ? { scope } : {}), ...(cursor ? { cursor } : {}) }).toString()}`,
  );

export const prayForPost = (id: string) => api<{ prayed: true; prayCount: number }>(`prayer-wall/${id}/pray`, { method: "POST", body: {}, auth: true });
export const reportWallPost = (id: string) => api<{ reported: true }>(`prayer-wall/${id}/report`, { method: "POST", body: {}, auth: true });
export const removeWallPost = (id: string) => api<{ deleted: true }>(`prayer-wall/${id}`, { method: "DELETE", auth: true });
