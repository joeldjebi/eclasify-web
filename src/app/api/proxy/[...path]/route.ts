import type { NextRequest } from "next/server";
import { forwardHeaders, isProxyAllowed, PROXY_MAX_BODY_BYTES, serverApiBase } from "@/lib/bff/core";
import { bffError, checkOrigin, forbiddenOrigin, json } from "@/lib/bff/http";
import { offlineMessage } from "@/lib/errors";
import { bffTranslator } from "@/lib/bff/i18n";

/**
 * Relais du navigateur vers l'API (évite le CORS et transmet l'adresse IP du fidèle).
 * Le jeton d'accès vient du navigateur (en-tête Authorization, gardé en mémoire) ; aucune
 * donnée de session n'est lue dans les cookies ici. Liste blanche de chemins (voir core.ts).
 */
type Ctx = { params: Promise<{ path: string[] }> };

async function relay(req: NextRequest, ctx: Ctx) {
  const { path } = await ctx.params;
  const joined = path.map(encodeURIComponent).join("/");
  if (!isProxyAllowed(req.method, joined)) {
    return bffError(req, 404, "notAvailable");
  }
  if (!checkOrigin(req)) return forbiddenOrigin(req);
  // Corps trop gros : refusé avant d'être relayé (le flux n'est pas lu en mémoire)
  if (Number(req.headers.get("content-length") ?? 0) > PROXY_MAX_BODY_BYTES) return bffError(req, 413, "tooLarge");

  const target = `${serverApiBase()}/${joined}${req.nextUrl.search}`;
  const hasBody = !["GET", "HEAD"].includes(req.method);
  try {
    const res = await fetch(target, {
      method: req.method,
      headers: forwardHeaders(req.headers),
      body: hasBody ? req.body : undefined,
      cache: "no-store",
      // Nécessaire pour relayer un corps en flux (photo de profil en multipart)
      ...(hasBody ? { duplex: "half" } : {}),
    } as RequestInit);
    const headers = new Headers();
    const ct = res.headers.get("content-type");
    if (ct) headers.set("content-type", ct);
    headers.set("cache-control", "no-store");
    const retry = res.headers.get("retry-after");
    if (retry) headers.set("retry-after", retry);
    return new Response(res.status === 204 ? null : res.body, { status: res.status, headers });
  } catch {
    return json({ statusCode: 503, message: offlineMessage(await bffTranslator(req.headers, "Errors")) }, 503);
  }
}

export const GET = relay;
export const POST = relay;
export const PUT = relay;
export const PATCH = relay;
export const DELETE = relay;
