import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { GET as proxyGet, POST as proxyPost } from "@/app/api/proxy/[...path]/route";
import { POST as logout } from "@/app/api/auth/logout/route";
import { POST as verify } from "@/app/api/auth/otp/verify/route";
import { POST as refresh } from "@/app/api/auth/refresh/route";
import { resetRotationCache } from "./core";

const SITE = "https://eclesify.com";

function req(path: string, init: { body?: unknown; cookie?: string; origin?: string | null } = {}) {
  const headers: Record<string, string> = {
    "content-type": "application/json",
    host: "eclesify.com",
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

describe("relais /api/proxy : boutique", () => {
  const ctx = (path: string) => ({ params: Promise.resolve({ path: path.split("/") }) });
  const get = (path: string, qs = "") => new NextRequest(`${SITE}/api/proxy/${path}${qs}`, { headers: { host: "eclesify.com" } });

  it("relaie la lecture publique et le devis avec leur requête, sans exiger de session", async () => {
    const f = mockApi(200, { items: [], total: 0, page: 1, limit: 12 });
    const res = await proxyGet(get("shop/organizations/eglise-source/products", "?category=BOOK&q=gr%C3%A2ce&page=2"), ctx("shop/organizations/eglise-source/products"));
    expect(res.status).toBe(200);
    const url = String(f.mock.calls[0][0]);
    expect(url).toMatch(/\/shop\/organizations\/eglise-source\/products\?category=BOOK&q=gr%C3%A2ce&page=2$/);
    expect(new Headers((f.mock.calls[0][1] as RequestInit).headers).get("authorization")).toBeNull();
  });

  it("relaie la création de commande avec le jeton du fidèle, et rend le lien de paiement", async () => {
    const f = mockApi(201, { id: "o1", checkoutUrl: "https://pay.fineopay.test/c/1" });
    const r = new NextRequest(`${SITE}/api/proxy/shop/orders`, {
      method: "POST",
      headers: { host: "eclesify.com", origin: SITE, "content-type": "application/json", authorization: "Bearer tok" },
      body: JSON.stringify({ variantId: "v", branchId: "b", quantity: 2, client: "web" }),
    });
    const res = await proxyPost(r, ctx("shop/orders"));
    expect(res.status).toBe(201);
    expect((await res.json()).checkoutUrl).toBe("https://pay.fineopay.test/c/1");
    const sent = f.mock.calls[0][1] as RequestInit;
    expect(new Headers(sent.headers).get("authorization")).toBe("Bearer tok");
  });

  it("refuse une commande venue d'une autre origine (CSRF) et ne relaie pas « mes achats » en écriture", async () => {
    const f = mockApi(200, {});
    const bad = new NextRequest(`${SITE}/api/proxy/shop/orders`, { method: "POST", headers: { host: "eclesify.com", origin: "https://evil.example", "content-type": "application/json" }, body: "{}" });
    expect((await proxyPost(bad, ctx("shop/orders"))).status).toBe(403);
    const mine = new NextRequest(`${SITE}/api/proxy/me/shop/orders`, { method: "POST", headers: { host: "eclesify.com", origin: SITE }, body: "{}" });
    expect((await proxyPost(mine, ctx("me/shop/orders"))).status).toBe(404);
    expect(f).not.toHaveBeenCalled();
  });

  it("relaie « mes achats » (GET) avec le curseur", async () => {
    const f = mockApi(200, { items: [], nextCursor: null });
    const res = await proxyGet(get("me/shop/orders", "?limit=20&cursor=abc"), ctx("me/shop/orders"));
    expect(res.status).toBe(200);
    expect(String(f.mock.calls[0][0])).toMatch(/\/me\/shop\/orders\?limit=20&cursor=abc$/);
  });
});
