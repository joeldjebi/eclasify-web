"use client";
/** Semences côté navigateur : appels à l'API via le relais du BFF (liste blanche : voir lib/bff/core.ts). */
import type { SeedTarget, SeedView } from "../seed";
import { api } from "./session";

export const createSeed = (target: SeedTarget, amount: number, message: string) =>
  api<SeedView>("seeds", {
    method: "POST",
    auth: true,
    body: { ...target.payload, amount, ...(message.trim() ? { message: message.trim() } : {}), client: "web" },
  });

export const fetchSeed = (id: string, signal?: AbortSignal) => api<SeedView>(`seeds/${id}`, { auth: true, signal });
