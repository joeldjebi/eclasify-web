/**
 * Session du fidèle côté navigateur.
 * - Jeton d'accès gardé EN MÉMOIRE uniquement (jamais dans localStorage).
 * - Renouvelé via le BFF `/api/auth/refresh` (refresh token en cookie httpOnly).
 * - Tous les appels passent par le relais `/api/proxy/…` (même origine : pas de CORS).
 */
import { rt } from "@/i18n/runtime";
import { ApiError, type ApiErrorBody } from "../errors";
import type { Me } from "../types";

type Listener = () => void;

export interface SessionState {
  status: "unknown" | "guest" | "authenticated";
  me: Me | null;
}

let accessToken: string | null = null;
let accessExp = 0;
let state: SessionState = { status: "unknown", me: null };
const listeners = new Set<Listener>();
let refreshing: Promise<string | null> | null = null;

export function getSession(): SessionState {
  return state;
}

const SERVER_STATE: SessionState = { status: "unknown", me: null };
export function getServerSession(): SessionState {
  return SERVER_STATE;
}

export function subscribe(l: Listener): () => void {
  listeners.add(l);
  return () => listeners.delete(l);
}

function setState(next: SessionState) {
  state = next;
  listeners.forEach((l) => l());
}

/** Expiration lue dans le JWT (sans vérification : sert seulement à anticiper le renouvellement). */
export function decodeExp(token: string): number {
  try {
    const part = token.split(".")[1] ?? "";
    const b64 = part.replace(/-/g, "+").replace(/_/g, "/");
    const json = JSON.parse(atob(b64.padEnd(b64.length + ((4 - (b64.length % 4)) % 4), "="))) as { exp?: number };
    return typeof json.exp === "number" ? json.exp * 1000 : Date.now() + 10 * 60_000;
  } catch {
    return Date.now() + 10 * 60_000;
  }
}

export function setAccessToken(token: string | null) {
  accessToken = token;
  accessExp = token ? decodeExp(token) : 0;
}

/** Cookie indicatif posé par le BFF : évite un appel de refresh inutile pour un visiteur. */
export function hasSessionHint(): boolean {
  return typeof document !== "undefined" && /(?:^|;\s*)ecl_session=1/.test(document.cookie);
}

async function parse(res: Response): Promise<unknown> {
  if (res.status === 204) return null;
  const text = await res.text();
  if (!text) return null;
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

/** Renouvelle le jeton (une seule requête à la fois). Renvoie null si la session est terminée. */
export function refreshAccessToken(): Promise<string | null> {
  if (refreshing) return refreshing;
  refreshing = (async () => {
    try {
      const res = await fetch("/api/auth/refresh", { method: "POST", credentials: "same-origin" });
      if (res.status === 401) {
        setAccessToken(null);
        if (state.status !== "guest") setState({ status: "guest", me: null });
        return null;
      }
      if (!res.ok) return accessToken; // API momentanément injoignable : on garde l'état
      const data = (await res.json()) as { accessToken: string };
      setAccessToken(data.accessToken);
      return data.accessToken;
    } catch {
      return accessToken;
    } finally {
      refreshing = null;
    }
  })();
  return refreshing;
}

async function validToken(): Promise<string | null> {
  if (accessToken && Date.now() < accessExp - 30_000) return accessToken;
  if (!accessToken && !hasSessionHint() && state.status !== "authenticated") return null;
  return refreshAccessToken();
}

export interface ApiOptions {
  method?: string;
  body?: unknown;
  /** Exige une session : sinon ApiError 401 sans appel réseau. */
  auth?: boolean;
  signal?: AbortSignal;
}

/** Lecture d'un fichier texte (WebVTT) via le relais du BFF ; la session est facultative. */
export async function apiText(path: string, signal?: AbortSignal): Promise<string> {
  const token = await validToken();
  let res: Response;
  try {
    res = await fetch(`/api/proxy/${path}`, { signal, headers: token ? { authorization: `Bearer ${token}` } : undefined, credentials: "same-origin" });
  } catch (err) {
    if ((err as Error)?.name === "AbortError") throw err;
    throw new ApiError(0, {});
  }
  if (!res.ok) throw new ApiError(res.status, {});
  return res.text();
}

/** Appel à l'API via le relais du BFF. `path` sans « / » initial, ex : `catalog/teachings?limit=5`. */
export async function api<T>(path: string, opts: ApiOptions = {}): Promise<T> {
  const method = opts.method ?? "GET";
  const doFetch = async (token: string | null) => {
    const headers: Record<string, string> = { accept: "application/json" };
    let body: BodyInit | undefined;
    if (opts.body instanceof FormData) body = opts.body;
    else if (opts.body !== undefined) {
      headers["content-type"] = "application/json";
      body = JSON.stringify(opts.body);
    }
    if (token) headers.authorization = `Bearer ${token}`;
    return fetch(`/api/proxy/${path}`, { method, headers, body, signal: opts.signal, credentials: "same-origin" });
  };

  let token = await validToken();
  if (opts.auth && !token) throw new ApiError(401, { message: rt("Errors.signInRequired") });
  let res: Response;
  try {
    res = await doFetch(token);
  } catch (err) {
    if ((err as Error)?.name === "AbortError") throw err;
    throw new ApiError(0, {});
  }
  if (res.status === 401 && token) {
    token = await refreshAccessToken();
    if (token) res = await doFetch(token);
  }
  const data = await parse(res);
  if (!res.ok) throw new ApiError(res.status, (data ?? {}) as ApiErrorBody);
  return data as T;
}

// ── Connexion / déconnexion ─────────────────────────────

async function post<T>(url: string, body?: unknown): Promise<T> {
  let res: Response;
  try {
    res = await fetch(url, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
      credentials: "same-origin",
    });
  } catch {
    throw new ApiError(0, {});
  }
  const data = await parse(res);
  if (!res.ok) throw new ApiError(res.status, (data ?? {}) as ApiErrorBody);
  return data as T;
}

export function requestOtp(country: string, phone: string) {
  return post<{ phone: string; retryAfterSec?: number; codeLength?: number }>("/api/auth/otp/request", { country, phone });
}

export async function verifyOtp(country: string, phone: string, code: string) {
  const data = await post<{ accessToken: string; deletionCancelled?: boolean }>("/api/auth/otp/verify", {
    country,
    phone,
    code,
  });
  setAccessToken(data.accessToken);
  await loadMe();
  return data;
}

export async function loadMe(): Promise<Me | null> {
  try {
    const me = await api<Me>("auth/me", { auth: true });
    setState({ status: "authenticated", me });
    return me;
  } catch (err) {
    if (err instanceof ApiError && err.status === 401) setState({ status: "guest", me: null });
    else if (state.status === "unknown") setState({ status: accessToken ? "authenticated" : "guest", me: null });
    return null;
  }
}

export function setMe(me: Me) {
  setState({ status: "authenticated", me });
}

/** Au démarrage : reprend la session si le cookie indicatif existe. */
export async function bootstrapSession() {
  if (!hasSessionHint()) {
    setState({ status: "guest", me: null });
    return;
  }
  const token = await refreshAccessToken();
  if (!token) {
    setState({ status: "guest", me: null });
    return;
  }
  await loadMe();
}

export async function logout() {
  try {
    await post("/api/auth/logout");
  } catch {
    // Hors ligne : on ferme quand même la session locale
  }
  setAccessToken(null);
  setState({ status: "guest", me: null });
}

/** Fin de session décidée ailleurs (compte supprimé…). */
export function endSessionLocally() {
  setAccessToken(null);
  setState({ status: "guest", me: null });
}
