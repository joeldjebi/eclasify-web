"use client";
/** Boutique côté navigateur : appels à l'API via le relais du BFF (liste blanche : voir lib/bff/core.ts). */
import type { OrderView, ShopProductPage, ShopQuote } from "../shop";
import { api } from "./session";

/** Chaîne de requête sans valeurs vides (api-server.ts est réservé au serveur). */
function qs(params: Record<string, string | number | undefined | null>): string {
  const sp = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) if (v !== undefined && v !== null && v !== "") sp.set(k, String(v));
  const s = sp.toString();
  return s ? `?${s}` : "";
}

export const fetchShopProducts = (slug: string, p: { category?: string; q?: string; page?: number; limit?: number }, signal?: AbortSignal) =>
  api<ShopProductPage>(`shop/organizations/${encodeURIComponent(slug)}/products${qs(p)}`, { signal });

export const fetchShopQuote = (variantId: string, branchId: string, quantity: number, signal?: AbortSignal, channel?: string | null) =>
  api<ShopQuote>(`shop/quote${qs({ variantId, branchId, quantity, channel })}`, { signal });

export const createOrder = (variantId: string, branchId: string, quantity: number, channel?: string | null) =>
  api<OrderView>("shop/orders", { method: "POST", auth: true, body: { variantId, branchId, quantity, ...(channel ? { channel } : {}), client: "web" } });

/** `id` : identifiant de la commande ou du paiement (la page de retour n'a que ce dernier). */
export const fetchOrder = (id: string, signal?: AbortSignal) => api<OrderView>(`shop/orders/${id}`, { auth: true, signal });

export const fetchMyOrders = (cursor?: string | null, limit = 20, signal?: AbortSignal) =>
  api<{ items: OrderView[]; nextCursor: string | null }>(`me/shop/orders${qs({ limit, cursor })}`, { auth: true, signal });
