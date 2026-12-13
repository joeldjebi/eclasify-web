import type { NextRequest } from "next/server";
import type { TokenPair } from "@/lib/bff/core";
import { callApi, checkOrigin, forbiddenOrigin, json, setSessionCookies } from "@/lib/bff/http";

/**
 * Valider le code : relais vers POST /auth/otp/verify. Le refresh token est rangé dans un cookie
 * httpOnly ; seul le jeton d'accès (courte durée) est renvoyé au navigateur.
 */
export async function POST(req: NextRequest) {
  if (!checkOrigin(req)) return forbiddenOrigin();
  const body = (await req.json().catch(() => null)) as { country?: unknown; phone?: unknown; code?: unknown } | null;
  if (!body || typeof body.country !== "string" || typeof body.phone !== "string" || typeof body.code !== "string") {
    return json({ statusCode: 400, message: "Saisissez le code reçu par SMS." }, 400);
  }
  const { status, data } = await callApi(req, "auth/otp/verify", {
    method: "POST",
    body: { country: body.country, phone: body.phone, code: body.code },
  });
  if (status !== 200 || !data || typeof (data as TokenPair).refreshToken !== "string") {
    // 401 « code invalide » : message dédié (ce n'est pas une session expirée)
    if (status === 401) {
      return json({ statusCode: 400, message: "Ce code ne correspond pas ou a expiré. Vérifiez-le ou demandez-en un nouveau." }, 400);
    }
    return json(data, status === 200 ? 502 : status);
  }
  const { accessToken, refreshToken, ...rest } = data as TokenPair & Record<string, unknown>;
  const res = json({ accessToken, ...rest });
  setSessionCookies(res, req, refreshToken);
  return res;
}
