"use client";
/** Semences côté navigateur : appels à l'API via le relais du BFF (liste blanche : voir lib/bff/core.ts). */
import type { SeedQuote, SeedTarget, SeedView } from "../seed";
import { api } from "./session";

export const createSeed = (target: SeedTarget, amount: number, message: string, channel?: string | null) =>
  api<SeedView>("seeds", {
    method: "POST",
    auth: true,
    body: { ...target.payload, amount, ...(message.trim() ? { message: message.trim() } : {}), ...(channel ? { channel } : {}), client: "web" },
  });

export const fetchSeed = (id: string, signal?: AbortSignal) => api<SeedView>(`seeds/${id}`, { auth: true, signal });

/** Devis des frais de service (public) : prix, frais, total payé et qui supporte les frais. */
export const fetchSeedQuote = (branchId: string, amount: number, signal?: AbortSignal, channel?: string | null) =>
  api<SeedQuote>(`seeds/quote?branchId=${encodeURIComponent(branchId)}&amount=${amount}&type=SEED${channel ? `&channel=${encodeURIComponent(channel)}` : ""}`, { signal });
