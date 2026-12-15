import type { NextRequest } from "next/server";
import { callApi, checkOrigin, clearSessionCookies, forbiddenOrigin, json, readRefreshCookie } from "@/lib/bff/http";

/** Se déconnecter : révoque le refresh token côté API et efface les cookies. */
export async function POST(req: NextRequest) {
  if (!checkOrigin(req)) return forbiddenOrigin(req);
  const token = readRefreshCookie(req);
  if (token) await callApi(req, "auth/logout", { method: "POST", body: { refreshToken: token } });
  const res = json({ ok: true });
  clearSessionCookies(res, req);
  return res;
}
