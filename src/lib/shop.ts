/**
 * Boutique côté fidèle : types de l'API, règles d'affichage (prix, quantité, branches) et statuts
 * de commande, partagés et testés. Textes : espaces de messages « Shop… ».
 */
import type { Locale } from "@/i18n/config";
import { formatAmount } from "./format";
import type { CreatedChannelFields, QuoteChannelFields } from "./payment";

export const PRODUCT_CATEGORIES = ["BOOK", "MAGAZINE", "MUSIC", "BIBLE", "CLOTHING", "OTHER"] as const;
export type ProductCategory = (typeof PRODUCT_CATEGORIES)[number];

export interface ShopProductCard {
  id: string;
  title: string;
  category: ProductCategory;
  image: string | null;
  priceMin: number | null;
  priceMax: number | null;
  /** false : épuisé (aucune branche n'a de stock) */
  available: boolean;
  currencyCode: string;
  currencySymbol: string;
  currencyDecimals: number;
  organization: { id: string; name: string; slug: string };
}

export interface ShopProductPage {
  items: ShopProductCard[];
  total: number;
  page: number;
  limit: number;
}

export interface ShopBranch {
  id: string;
  name: string;
  city: string | null;
  address: string | null;
  stock: { variantId: string; available: number }[];
}

export interface ShopProduct extends ShopProductCard {
  description: string | null;
  images: string[];
  maxPerOrder: number | null;
  variants: { id: string; name: string; price: number; available: boolean }[];
  branches: ShopBranch[];
  teachings: { id: string; title: string }[];
  series: { id: string; title: string }[];
}

/** GET /shop/quote */
export interface ShopQuote extends QuoteChannelFields {
  variantId: string;
  productId: string;
  quantity: number;
  unitPrice: number;
  subtotal: number;
  serviceFee: number;
  serviceFeeRate: number;
  total: number;
  feeBearer: "PAYER" | "ORGANIZATION";
  providerFeesPaidByPayer: boolean;
  currency: string;
  currencySymbol: string;
  currencyDecimals: number;
}

export type OrderStatus = "PENDING_PAYMENT" | "PAID" | "READY" | "PICKED_UP" | "CANCELLED" | "EXPIRED";

/** Commande vue par l'acheteur (POST /shop/orders, GET /shop/orders/:id, GET /me/shop/orders). */
export interface OrderView extends CreatedChannelFields {
  id: string;
  number: string;
  status: OrderStatus;
  organization: { id: string; name: string; slug: string };
  branch: { id: string; name: string; city: string | null; address: string | null };
  items: {
    id: string;
    productId: string;
    variantId: string;
    productTitle: string;
    variantName: string | null;
    image: string | null;
    unitPrice: number;
    quantity: number;
    lineTotal: number;
  }[];
  subtotal: number;
  serviceFee: number;
  total: number;
  providerFeesPaidByPayer: boolean;
  currencySymbol: string;
  receiptNumber: string | null;
  checkoutUrl: string | null;
  reservedUntil: string | null;
  createdAt: string;
  paidAt: string | null;
  readyAt: string | null;
  pickedUpAt: string | null;
  /** Présents seulement quand la commande est payée ou prête */
  pickupCode: string | null;
  pickupToken: string | null;
}

export type OrderOutcome = "pending" | "success" | "failed";

/** Ce que le fidèle voit : en attente de paiement, payée (à retirer ou retirée), ou échouée (annulée, expirée). */
export function orderOutcome(status: OrderStatus): OrderOutcome {
  if (status === "PENDING_PAYMENT") return "pending";
  if (status === "CANCELLED" || status === "EXPIRED") return "failed";
  return "success";
}

/** Délai entre deux interrogations du statut, puis arrêt après ~3 minutes d'attente (comme les semences). */
export const ORDER_POLL_MS = 3000;
export const ORDER_POLL_MAX = 60;

/** Libellé de prix d'une carte : « 5 000 FCFA » ou « À partir de 5 000 FCFA » ; `from` est le texte « À partir de {price} ». */
export function priceLabel(p: Pick<ShopProductCard, "priceMin" | "priceMax" | "currencySymbol">, from: (price: string) => string, locale: Locale): string | null {
  if (p.priceMin === null) return null;
  const min = formatAmount(p.priceMin, p.currencySymbol, locale);
  return p.priceMax !== null && p.priceMax > p.priceMin ? from(min) : min;
}

/** Branches de retrait qui ont du stock pour cette variante. */
export function branchesFor(product: Pick<ShopProduct, "branches">, variantId: string | null): ShopBranch[] {
  if (!variantId) return [];
  return product.branches.filter((b) => b.stock.some((s) => s.variantId === variantId && s.available > 0));
}

/** Quantité maximale commandable (stock de la branche, plafonné par le produit) ; 0 si inconnue. */
export function maxQuantity(product: Pick<ShopProduct, "branches" | "maxPerOrder">, variantId: string | null, branchId: string | null): number {
  const b = product.branches.find((x) => x.id === branchId);
  const s = b?.stock.find((x) => x.variantId === variantId);
  if (!s) return 0;
  return Math.max(0, product.maxPerOrder ? Math.min(s.available, product.maxPerOrder) : s.available);
}

/** Ramène une saisie dans [1, max]. */
export function clampQuantity(n: number, max: number): number {
  if (!Number.isFinite(n)) return 1;
  return Math.min(Math.max(1, Math.floor(n)), Math.max(1, max));
}

/** Adresse de la page produit. */
export const productHref = (id: string) => `/boutique/produit/${id}`;

/** Le retour FineoPay ajoute ses paramètres : `from` peut valoir « app?reference=… ». */
export function isFromApp(from: string | undefined): boolean {
  return from?.split("?")[0] === "app";
}

/** Lien profond de l'application pour reprendre le suivi d'une commande. */
export const appReturnLink = (id: string) => `eclesify://app/shop-return/${id}`;
