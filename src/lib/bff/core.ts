/**
 * BFF (backend for frontend) : logique pure, testée, utilisée par les route handlers
 * `src/app/api/**`. Le refresh token ne quitte jamais le serveur Next : il vit dans un cookie
 * httpOnly ; le navigateur ne garde que le jeton d'accès, en mémoire.
 */
import { createHash } from "node:crypto";
import { acceptLanguageFor, LOCALE_COOKIE, resolveLocale, type Locale } from "@/i18n/config";
import { API_URL } from "../config";

/** Adresse de l'API vue par le serveur (API_INTERNAL_URL sur le serveur de production). */
export function serverApiBase(): string {
  const internal = process.env.API_INTERNAL_URL?.trim();
  return (internal || API_URL).replace(/\/+$/, "");
}

export const REFRESH_TTL_DAYS = Number(process.env.REFRESH_COOKIE_DAYS || 30);

/** Nom du cookie : préfixe `__Host-` en HTTPS (domaine exact, Path=/, Secure obligatoires). */
export function refreshCookieName(secure: boolean): string {
  return secure ? "__Host-ecl_rt" : "ecl_rt";
}

/** Cookie lisible par le script, sans valeur sensible : « une session existe, tente un refresh ». */
export const SESSION_HINT_COOKIE = "ecl_session";

export interface CookieOptions {
  httpOnly: boolean;
  secure: boolean;
  sameSite: "lax" | "strict";
  path: string;
  maxAge: number;
}

export function refreshCookieOptions(secure: boolean, maxAgeSec = REFRESH_TTL_DAYS * 86_400): CookieOptions {
  return { httpOnly: true, secure, sameSite: "lax", path: "/", maxAge: maxAgeSec };
}

export function hintCookieOptions(secure: boolean, maxAgeSec = REFRESH_TTL_DAYS * 86_400): CookieOptions {
  return { httpOnly: false, secure, sameSite: "lax", path: "/", maxAge: maxAgeSec };
}

/** HTTPS ? (derrière Apache : X-Forwarded-Proto). */
export function isSecureRequest(headers: Headers, url: string): boolean {
  const proto = headers.get("x-forwarded-proto")?.split(",")[0]?.trim();
  if (proto) return proto === "https";
  return url.startsWith("https:");
}

/** Hôte public de la requête (X-Forwarded-Host derrière Apache, sinon Host). */
export function requestHost(headers: Headers): string | null {
  const xfh = headers.get("x-forwarded-host")?.split(",")[0]?.trim();
  return xfh || headers.get("host");
}

const SAFE_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);

/**
 * Protection CSRF des routes qui changent un état : en plus du cookie SameSite=Lax, on exige que
 * l'en-tête Origin (ou à défaut Sec-Fetch-Site) désigne ce site.
 */
export function isAllowedOrigin(method: string, headers: Headers, extraOrigins: string[] = []): boolean {
  if (SAFE_METHODS.has(method.toUpperCase())) return true;
  const origin = headers.get("origin");
  if (origin) {
    if (origin === "null") return false;
    let host: string;
    try {
      host = new URL(origin).host;
    } catch {
      return false;
    }
    if (host === requestHost(headers)) return true;
    return extraOrigins.some((o) => {
      try {
        return new URL(o).host === host;
      } catch {
        return false;
      }
    });
  }
  // Sans Origin (rare pour un POST moderne) : seule une requête du même site est acceptée
  return headers.get("sec-fetch-site") === "same-origin";
}

/**
 * Adresse IP du fidèle à transmettre à l'API (limites par adresse, empreinte d'écoute).
 * Derrière Apache, la dernière valeur de X-Forwarded-For est celle ajoutée par Apache : la seule fiable.
 */
export function clientIp(headers: Headers): string | null {
  const xff = headers.get("x-forwarded-for");
  if (xff) {
    const parts = xff.split(",").map((p) => p.trim()).filter(Boolean);
    const last = parts[parts.length - 1];
    if (last) return last;
  }
  return headers.get("x-real-ip");
}

/** Valeur d'un cookie dans l'en-tête `Cookie` (sans dépendre de NextRequest). */
export function readCookie(headers: Headers, name: string): string | undefined {
  const raw = headers.get("cookie");
  if (!raw) return undefined;
  for (const part of raw.split(";")) {
    const i = part.indexOf("=");
    if (i > 0 && part.slice(0, i).trim() === name) return decodeURIComponent(part.slice(i + 1).trim());
  }
  return undefined;
}

/** Langue choisie par le fidèle pour cette requête : cookie NEXT_LOCALE, puis navigateur, puis français. */
export function requestLocaleOf(headers: Headers): Locale {
  return resolveLocale(readCookie(headers, LOCALE_COOKIE), headers.get("accept-language"));
}

/**
 * En-têtes envoyés à l'API depuis le BFF. `Accept-Language` reflète la langue CHOISIE sur le site
 * (cookie), pas seulement celle du navigateur : l'API répond alors dans la langue de l'interface.
 */
export function forwardHeaders(incoming: Headers, extra: Record<string, string> = {}): Headers {
  const h = new Headers();
  h.set("accept", "application/json");
  const ct = incoming.get("content-type");
  if (ct) h.set("content-type", ct);
  const auth = incoming.get("authorization");
  if (auth && /^Bearer\s+\S+$/i.test(auth)) h.set("authorization", auth);
  const ip = clientIp(incoming);
  if (ip) h.set("x-forwarded-for", ip);
  const ua = incoming.get("user-agent");
  if (ua) h.set("user-agent", ua);
  h.set("accept-language", acceptLanguageFor(requestLocaleOf(incoming)));
  for (const [k, v] of Object.entries(extra)) h.set(k, v);
  return h;
}

/**
 * Chemins de l'API que le navigateur peut joindre via le relais `/api/proxy/…`.
 * Les routes de session (otp, refresh, logout) ont leurs propres handlers ; l'administration est exclue.
 */
const PROXY_RULES: { re: RegExp; methods: string[] }[] = [
  { re: /^catalog(\/[\w\-./]*)?$/, methods: ["GET", "POST"] },
  { re: /^countries(\/[A-Za-z]{2}(\/cities)?)?$/, methods: ["GET"] },
  { re: /^id-document-types$/, methods: ["GET"] },
  { re: /^lives(\/[\w-]+)?$/, methods: ["GET"] },
  { re: /^organizations\/[\w-]+\/lives$/, methods: ["GET"] },
  { re: /^me\/(likes|follows|progress|history)(\/[\w\-/]*)?$/, methods: ["GET", "PUT", "DELETE"] },
  { re: /^teachings\/[\w-]+\/comments$/, methods: ["POST"] },
  { re: /^comments\/[\w-]+$/, methods: ["PATCH", "DELETE"] },
  // Impact (« Ce message m'a aidé ») et témoignages publics
  { re: /^teachings\/[\w-]+\/impact$/, methods: ["GET", "POST", "DELETE"] },
  { re: /^teachings\/[\w-]+\/testimonies$/, methods: ["GET"] },
  { re: /^testimonies\/(featured|charter)$/, methods: ["GET"] },
  // Témoignages V2 : droit de témoigner (80 % écoutés), séries, envoi de la note vocale ou de la vidéo
  { re: /^teachings\/[\w-]+\/subtitles\/(fr|en)\.vtt$/, methods: ["GET"] },
  { re: /^teachings\/[\w-]+\/testimony-eligibility$/, methods: ["GET"] },
  { re: /^series\/[\w-]+\/testimony-eligibility$/, methods: ["GET"] },
  { re: /^series\/[\w-]+\/testimonies$/, methods: ["GET", "POST"] },
  { re: /^testimonies\/media$/, methods: ["POST"] },
  { re: /^testimonies\/media\/[\w-]+$/, methods: ["GET"] },
  { re: /^testimonies\/[\w-]+\/report$/, methods: ["POST"] },
  { re: /^comments\/[\w-]+\/(like|report)$/, methods: ["PUT", "DELETE", "POST"] },
  // Prière : demandes privées du fidèle connecté et mur de prière (jamais la boîte de l'église)
  { re: /^me\/prayer-requests(\/churches)?$/, methods: ["GET", "POST"] },
  { re: /^me\/prayer-requests\/eligibility$/, methods: ["GET"] },
  // DELETE accepte ?confirm=true (suppression malgré des intercesseurs engagés)
  { re: /^me\/prayer-requests\/[\w-]+$/, methods: ["GET", "DELETE"] },
  { re: /^me\/prayer-requests\/[\w-]+\/(answered|close)$/, methods: ["POST"] },
  // Témoignage d'exaucement (facultatif, publiable sur la page des intercesseurs après validation)
  { re: /^me\/prayer-requests\/[\w-]+\/prayer-log$/, methods: ["GET"] },
  { re: /^me\/prayer-requests\/[\w-]+\/notifications$/, methods: ["PATCH"] },
  { re: /^me\/prayer-requests\/[\w-]+\/testimony$/, methods: ["POST", "PATCH", "DELETE"] },
  // Offrandes directes aux intercesseurs, portefeuille, identité (multipart : selfie) et retraits
  { re: /^me\/prayer-requests\/[\w-]+\/offering-quote$/, methods: ["GET"] },
  { re: /^me\/prayer-requests\/[\w-]+\/offerings$/, methods: ["POST"] },
  { re: /^me\/offerings$/, methods: ["GET"] },
  { re: /^me\/offerings\/[\w-]+$/, methods: ["GET"] },
  { re: /^me\/intercessor\/wallet$/, methods: ["GET"] },
  { re: /^me\/intercessor\/kyc$/, methods: ["GET", "POST"] },
  { re: /^me\/intercessor\/withdrawals$/, methods: ["POST"] },
  { re: /^me\/intercessor\/withdrawals\/quote$/, methods: ["GET"] },
  { re: /^me\/intercessor\/withdrawals\/[\w-]+$/, methods: ["DELETE"] },
  { re: /^prayer-testimonies\/[\w-]+\/report$/, methods: ["POST"] },
  // Annuaire public des intercesseurs (lisible sans connexion)
  { re: /^intercessors$/, methods: ["GET"] },
  { re: /^intercessors\/[\w-]+$/, methods: ["GET"] },
  { re: /^intercessors\/[\w-]+\/testimonies$/, methods: ["GET"] },
  { re: /^prayer-wall(\/mine)?$/, methods: ["GET"] },
  { re: /^prayer-wall\/[\w-]+$/, methods: ["DELETE"] },
  { re: /^prayer-wall\/[\w-]+\/(pray|report)$/, methods: ["POST"] },
  // Intercesseurs : profil du fidèle, sujets à porter, engagements (créneaux, pointage), signalement
  { re: /^me\/intercessor$/, methods: ["GET", "POST", "PATCH"] },
  { re: /^intercession\/requests$/, methods: ["GET"] },
  { re: /^intercession\/requests\/[\w-]+$/, methods: ["GET"] },
  { re: /^intercession\/requests\/[\w-]+\/commit$/, methods: ["POST"] },
  { re: /^intercession\/commitments$/, methods: ["GET"] },
  { re: /^intercession\/commitments\/[\w-]+$/, methods: ["PATCH", "DELETE"] },
  { re: /^intercession\/commitments\/[\w-]+\/check-in$/, methods: ["POST"] },
  { re: /^intercessors\/[\w-]+\/report$/, methods: ["POST"] },
  // Serviteurs de Dieu (profils solo, sans église) : annuaire public, suivi, signalement, demande et identité (multipart : selfie)
  { re: /^servant-types$/, methods: ["GET"] },
  { re: /^servants$/, methods: ["GET"] },
  { re: /^servants\/[\w-]+$/, methods: ["GET"] },
  { re: /^servants\/[\w-]+\/follow$/, methods: ["POST", "DELETE"] },
  { re: /^servants\/[\w-]+\/report$/, methods: ["POST"] },
  { re: /^me\/servant$/, methods: ["GET", "POST", "PATCH"] },
  { re: /^me\/servant\/eligibility$/, methods: ["GET"] },
  { re: /^me\/servant\/reactivation$/, methods: ["POST"] },
  { re: /^me\/servant\/kyc$/, methods: ["GET", "POST"] },
  // Semences : création du paiement FineoPay, statut après le retour, « Mes semences » (le callback n'est jamais joignable d'ici)
  { re: /^seeds$/, methods: ["POST"] },
  { re: /^seeds\/[\w-]+$/, methods: ["GET"] },
  { re: /^me\/seeds$/, methods: ["GET"] },
  // Boutique : lecture publique (produits, liés aux messages et séries, devis), commande FineoPay, suivi et « Mes achats »
  { re: /^shop\/organizations\/[\w-]+\/products$/, methods: ["GET"] },
  { re: /^shop\/products\/[\w-]+$/, methods: ["GET"] },
  { re: /^shop\/(teachings|series)\/[\w-]+\/products$/, methods: ["GET"] },
  { re: /^shop\/quote$/, methods: ["GET"] },
  { re: /^shop\/orders$/, methods: ["POST"] },
  { re: /^shop\/orders\/[\w-]+$/, methods: ["GET"] },
  { re: /^me\/shop\/orders$/, methods: ["GET"] },
  { re: /^auth\/me$/, methods: ["GET", "PATCH", "DELETE"] },
  { re: /^auth\/me\/avatar$/, methods: ["POST", "DELETE"] },
  { re: /^auth\/me\/deletion\/(request|cancel)$/, methods: ["POST"] },
];

/** Taille maximale d'un corps relayé (le selfie de l'intercesseur fait 5 Mo au plus, plus l'enveloppe multipart). */
export const PROXY_MAX_BODY_BYTES = 6 * 1024 * 1024;

export function isProxyAllowed(method: string, path: string): boolean {
  if (path.includes("..") || path.includes("//")) return false;
  const m = method.toUpperCase();
  return PROXY_RULES.some((r) => r.re.test(path) && r.methods.includes(m));
}

// ── Rafraîchissements simultanés ─────────────────────────────
// L'API révoque un refresh token dès qu'il est utilisé. Si deux onglets rafraîchissent en même
// temps avec le même cookie, le second échouerait et déconnecterait le fidèle : on garde donc
// quelques secondes le résultat de la rotation, indexé par l'empreinte de l'ancien jeton.

export interface TokenPair {
  accessToken: string;
  refreshToken: string;
}

const GRACE_MS = 20_000;
const inflight = new Map<string, { at: number; promise: Promise<TokenPair> }>();

export function tokenFingerprint(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export async function rotateOnce(
  refreshToken: string,
  rotate: (t: string) => Promise<TokenPair>,
  now: () => number = Date.now,
): Promise<TokenPair> {
  const key = tokenFingerprint(refreshToken);
  const t = now();
  for (const [k, v] of inflight) if (t - v.at > GRACE_MS) inflight.delete(k);
  const existing = inflight.get(key);
  if (existing) return existing.promise;
  const promise = rotate(refreshToken);
  inflight.set(key, { at: t, promise });
  promise.catch(() => inflight.delete(key));
  return promise;
}

/** Pour les tests. */
export function resetRotationCache() {
  inflight.clear();
}

/** Expiration (ms epoch) lue dans un JWT, sans vérifier la signature (usage d'affichage seulement). */
export function jwtExpiry(token: string): number | null {
  const part = token.split(".")[1];
  if (!part) return null;
  try {
    const json = JSON.parse(Buffer.from(part.replace(/-/g, "+").replace(/_/g, "/"), "base64").toString("utf8")) as {
      exp?: number;
    };
    return typeof json.exp === "number" ? json.exp * 1000 : null;
  } catch {
    return null;
  }
}
