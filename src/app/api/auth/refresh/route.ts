import type { NextRequest } from "next/server";
import { rotateOnce, serverApiBase, forwardHeaders, type TokenPair } from "@/lib/bff/core";
import { ApiError } from "@/lib/errors";
import { bffError, checkOrigin, clearSessionCookies, forbiddenOrigin, json, readRefreshCookie, setSessionCookies } from "@/lib/bff/http";

/** Renouveler le jeton d'accès à partir du cookie httpOnly (rotation du refresh token). */
export async function POST(req: NextRequest) {
  if (!checkOrigin(req)) return forbiddenOrigin(req);
  const token = readRefreshCookie(req);
  if (!token) return bffError(req, 401, "noSession");

  try {
    const pair = await rotateOnce(token, async (t) => {
      const headers = forwardHeaders(req.headers, { "content-type": "application/json" });
      headers.delete("authorization");
      const res = await fetch(`${serverApiBase()}/auth/refresh`, {
        method: "POST",
        headers,
        body: JSON.stringify({ refreshToken: t }),
        cache: "no-store",
      });
      const data = (await res.json().catch(() => ({}))) as Partial<TokenPair>;
      if (!res.ok || !data.accessToken || !data.refreshToken) throw new ApiError(res.status, data as never);
      return data as TokenPair;
    });
    const res = json({ accessToken: pair.accessToken });
    setSessionCookies(res, req, pair.refreshToken);
    return res;
  } catch (err) {
    // Session révoquée ou expirée : on efface les cookies. API injoignable : on les garde.
    if (err instanceof ApiError && (err.status === 401 || err.status === 400 || err.status === 403)) {
      const res = await bffError(req, 401, "sessionEnded");
      clearSessionCookies(res, req);
      return res;
    }
    return bffError(req, 503, "unstable");
  }
}
