import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { POST as logout } from "@/app/api/auth/logout/route";
import { POST as verify } from "@/app/api/auth/otp/verify/route";
import { POST as refresh } from "@/app/api/auth/refresh/route";
import { resetRotationCache } from "./core";

const SITE = "https://front.3virgules.online";

function req(path: string, init: { body?: unknown; cookie?: string; origin?: string | null } = {}) {
  const headers: Record<string, string> = {
    "content-type": "application/json",
    host: "front.3virgules.online",
    "x-forwarded-proto": "https",
    "x-forwarded-for": "41.202.1.1",
  };
  if (init.origin !== null) headers.origin = init.origin ?? SITE;
  if (init.cookie) headers.cookie = init.cookie;
  return new NextRequest(`${SITE}${path}`, {
    method: "POST",
    headers,
    body: init.body === undefined ? undefined : JSON.stringify(init.body),
  });
}

function mockApi(status: number, body: unknown) {
  return vi.spyOn(globalThis, "fetch").mockResolvedValue(new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } }));
}

beforeEach(() => resetRotationCache());
afterEach(() => vi.restoreAllMocks());

describe("POST /api/auth/otp/verify", () => {
  it("range le refresh token dans un cookie httpOnly et ne renvoie que le jeton d'accès", async () => {
    const f = mockApi(200, { accessToken: "acc", refreshToken: "ref-123" });
    const res = await verify(req("/api/auth/otp/verify", { body: { country: "CI", phone: "0700000000", code: "2604" } }));
    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json).toEqual({ accessToken: "acc" });
    const setCookie = res.headers.get("set-cookie") ?? "";
    expect(setCookie).toContain("__Host-ecl_rt=ref-123");
    expect(setCookie.toLowerCase()).toContain("httponly");
    expect(setCookie.toLowerCase()).toContain("samesite=lax");
    expect(setCookie.toLowerCase()).toContain("secure");
    // L'IP du fidèle est transmise à l'API
    const sent = f.mock.calls[0][1] as RequestInit;
    expect(new Headers(sent.headers).get("x-forwarded-for")).toBe("41.202.1.1");
  });
  it("traduit un code erroné en message doux, sans cookie", async () => {
    mockApi(401, { statusCode: 401, message: "Code invalide ou expiré." });
    const res = await verify(req("/api/auth/otp/verify", { body: { country: "CI", phone: "0700000000", code: "0000" } }));
    expect(res.status).toBe(400);
    expect((await res.json()).message).toMatch(/ne correspond pas/);
    expect(res.headers.get("set-cookie")).toBeNull();
  });
  it("refuse une requête d'une autre origine (CSRF)", async () => {
    const f = mockApi(200, {});
    const res = await verify(req("/api/auth/otp/verify", { origin: "https://evil.example", body: { country: "CI", phone: "1", code: "1" } }));
    expect(res.status).toBe(403);
    expect(f).not.toHaveBeenCalled();
  });
});

describe("POST /api/auth/refresh", () => {
  it("sans cookie : 401 sans appel à l'API", async () => {
    const f = mockApi(200, {});
    const res = await refresh(req("/api/auth/refresh"));
    expect(res.status).toBe(401);
    expect(f).not.toHaveBeenCalled();
  });
  it("fait tourner le refresh token", async () => {
    const f = mockApi(200, { accessToken: "acc2", refreshToken: "ref-2" });
    const res = await refresh(req("/api/auth/refresh", { cookie: "__Host-ecl_rt=ref-1" }));
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ accessToken: "acc2" });
    expect(res.headers.get("set-cookie")).toContain("__Host-ecl_rt=ref-2");
    expect(JSON.parse(String((f.mock.calls[0][1] as RequestInit).body))).toEqual({ refreshToken: "ref-1" });
  });
  it("session révoquée : efface les cookies", async () => {
    mockApi(401, { message: "Session expirée, reconnectez-vous." });
    const res = await refresh(req("/api/auth/refresh", { cookie: "__Host-ecl_rt=old" }));
    expect(res.status).toBe(401);
    expect(res.headers.get("set-cookie")).toMatch(/__Host-ecl_rt=;/);
  });
  it("API injoignable : garde les cookies", async () => {
    vi.spyOn(globalThis, "fetch").mockRejectedValue(new TypeError("fetch failed"));
    const res = await refresh(req("/api/auth/refresh", { cookie: "__Host-ecl_rt=keep" }));
    expect(res.status).toBe(503);
    expect(res.headers.get("set-cookie")).toBeNull();
  });
});

describe("POST /api/auth/logout", () => {
  it("révoque côté API et efface les cookies", async () => {
    const f = mockApi(200, {});
    const res = await logout(req("/api/auth/logout", { cookie: "__Host-ecl_rt=bye" }));
    expect(res.status).toBe(200);
    expect(JSON.parse(String((f.mock.calls[0][1] as RequestInit).body))).toEqual({ refreshToken: "bye" });
    expect(res.headers.get("set-cookie")).toMatch(/Max-Age=0/i);
  });
});
