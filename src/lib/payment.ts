/**
 * Moyens de paiement du second agrégateur (FineoPay PSP) : types de l'API et règles partagées
 * entre les semences et la boutique. Avec l'agrégateur à lien (FINEOPAY_LINK), rien de tout cela n'apparaît.
 */
export type PaymentProvider = "FINEOPAY_LINK" | "FINEOPAY_PSP";
export type ChannelType = "mobile_money" | "card";

export interface PaymentChannel {
  code: string;
  name: string;
  type: ChannelType;
}

/** Champs ajoutés aux devis (GET /seeds/quote, GET /shop/quote) ; tous facultatifs (API plus ancienne). */
export interface QuoteChannelFields {
  provider?: PaymentProvider;
  channel?: string | null;
  channels?: PaymentChannel[];
}

/** Instruction à montrer au payeur (code USSD, message de validation, lien…). */
export interface ValidationItem {
  method: string;
  data: string;
}

/** Champs ajoutés aux réponses de création (POST /seeds, POST /shop/orders). */
export interface CreatedChannelFields {
  provider?: PaymentProvider;
  channel?: string | null;
  validationData?: ValidationItem[] | null;
}

/** Canaux proposés par un devis : seulement avec l'agrégateur PSP et une liste non vide. */
export function pspChannels(q: QuoteChannelFields | null | undefined): PaymentChannel[] | null {
  if (!q || q.provider !== "FINEOPAY_PSP" || !Array.isArray(q.channels) || q.channels.length === 0) return null;
  return q.channels;
}

/** Instructions à afficher quand aucune URL de paiement n'est renvoyée ; null s'il n'y en a pas. */
export function instructionsOf(r: CreatedChannelFields): ValidationItem[] | null {
  const list = (r.validationData ?? []).filter((v) => v && typeof v.data !== "undefined" && v.data !== null && String(v.data).trim() !== "");
  return list.length ? list.map((v) => ({ method: String(v.method ?? ""), data: String(v.data) })) : null;
}

export const isCodeMethod = (method: string) => /ussd|code/i.test(method);
export const isLinkMethod = (method: string) => /^link$|url/i.test(method);
export const isHttpUrl = (s: string) => /^https?:\/\//i.test(s.trim());

/** Délai entre deux interrogations du statut et nombre maximal (~3 minutes). */
export const CHANNEL_POLL_MS = 3000;
export const CHANNEL_POLL_MAX = 60;
