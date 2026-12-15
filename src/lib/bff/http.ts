/** Petites aides pour les route handlers du BFF (Next). */
import { NextResponse, type NextRequest } from "next/server";
import { genericMessage, offlineMessage } from "../errors";
import { bffTranslator } from "./i18n";
import {
  forwardHeaders,
  hintCookieOptions,
  isAllowedOrigin,
  isSecureRequest,
  refreshCookieName,
  refreshCookieOptions,
  serverApiBase,
  SESSION_HINT_COOKIE,
} from "./core";
import { SITE_URL } from "../config";

export function json(body: unknown, status = 200) {
  return NextResponse.json(body, { status, headers: { "cache-control": "no-store" } });
}

export async function forbiddenOrigin(req: NextRequest) {
  const t = await bffTranslator(req.headers, "Bff");
  return json({ statusCode: 403, message: t("wrongOrigin") }, 403);
}

/** Réponse d'erreur du BFF avec un message de l'espace « Bff », dans la langue de la requête. */
export async function bffError(req: NextRequest, status: number, key: string) {
  const t = await bffTranslator(req.headers, "Bff");
  return json({ statusCode: status, message: t(key) }, status);
}

export function checkOrigin(req: NextRequest): boolean {
  return isAllowedOrigin(req.method, req.headers, [SITE_URL]);
}

/** Appel JSON à l'API depuis le serveur ; une API injoignable devient une 503 rassurante. */
export async function callApi(
  req: NextRequest,
  path: string,
  init: { method: string; body?: unknown; bearer?: string },
): Promise<{ status: number; data: unknown }> {
  const headers = forwardHeaders(req.headers, { "content-type": "application/json" });
  headers.delete("authorization");
  if (init.bearer) headers.set("authorization", `Bearer ${init.bearer}`);
  try {
    const res = await fetch(`${serverApiBase()}/${path}`, {
      method: init.method,
      headers,
      body: init.body === undefined ? undefined : JSON.stringify(init.body),
      cache: "no-store",
    });
    const text = await res.text();
    let data: unknown = null;
    try {
      data = text ? JSON.parse(text) : null;
    } catch {
      data = { message: res.ok ? undefined : genericMessage(await bffTranslator(req.headers, "Errors")) };
    }
    return { status: res.status, data };
  } catch {
    return { status: 503, data: { statusCode: 503, message: offlineMessage(await bffTranslator(req.headers, "Errors")) } };
  }
}

export function setSessionCookies(res: NextResponse, req: NextRequest, refreshToken: string) {
  const secure = isSecureRequest(req.headers, req.url);
  res.cookies.set(refreshCookieName(secure), refreshToken, refreshCookieOptions(secure));
  res.cookies.set(SESSION_HINT_COOKIE, "1", hintCookieOptions(secure));
}

export function clearSessionCookies(res: NextResponse, req: NextRequest) {
  const secure = isSecureRequest(req.headers, req.url);
  res.cookies.set(refreshCookieName(secure), "", refreshCookieOptions(secure, 0));
  res.cookies.set(SESSION_HINT_COOKIE, "", hintCookieOptions(secure, 0));
}

export function readRefreshCookie(req: NextRequest): string | undefined {
  const secure = isSecureRequest(req.headers, req.url);
  return req.cookies.get(refreshCookieName(secure))?.value || undefined;
}
