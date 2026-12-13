// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

function jwt(expInSec: number) {
  const b = (o: object) => btoa(JSON.stringify(o)).replace(/=+$/, "");
  return `${b({ alg: "none" })}.${b({ exp: Math.floor(Date.now() / 1000) + expInSec })}.sig`;
}
const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });

let s: typeof import("./session");

beforeEach(async () => {
  vi.resetModules();
  document.cookie = "ecl_session=; max-age=0";
  localStorage.clear();
  s = await import("./session");
});
afterEach(() => vi.restoreAllMocks());

describe("session navigateur", () => {
  it("ne garde jamais de jeton dans le stockage local", async () => {
    vi.spyOn(globalThis, "fetch").mockImplementation(async (url) => {
      if (String(url) === "/api/auth/otp/verify") return json(200, { accessToken: jwt(600) });
      return json(200, { id: "u1", firstName: "Awa", lastName: null, phone: "+2250700000000", email: null, avatarUrl: null });
    });
    await s.verifyOtp("CI", "0700000000", "2604");
    expect(s.getSession().status).toBe("authenticated");
    expect(s.getSession().me?.firstName).toBe("Awa");
    expect(JSON.stringify({ ...localStorage })).not.toMatch(/eyJ|accessToken/);
  });

  it("renouvelle le jeton une fois sur 401 puis rejoue la requête", async () => {
    s.setAccessToken(jwt(600));
    const calls: string[] = [];
    vi.spyOn(globalThis, "fetch").mockImplementation(async (url, init) => {
      calls.push(`${init?.method ?? "GET"} ${String(url)}`);
      if (String(url) === "/api/auth/refresh") return json(200, { accessToken: jwt(600) });
      const auth = new Headers(init?.headers).get("authorization");
      return calls.filter((c) => c.includes("/api/proxy/me/likes")).length === 1 ? json(401, { message: "Jeton invalide ou expiré." }) : json(200, { items: [], auth });
    });
    const r = await s.api<{ items: unknown[] }>("me/likes", { auth: true });
    expect(r.items).toEqual([]);
    expect(calls).toEqual(["GET /api/proxy/me/likes", "POST /api/auth/refresh", "GET /api/proxy/me/likes"]);
  });

  it("visiteur sans session : aucune tentative de refresh, ApiError 401 pour les routes protégées", async () => {
    const f = vi.spyOn(globalThis, "fetch");
    await expect(s.api("me/likes", { auth: true })).rejects.toMatchObject({ status: 401 });
    expect(f).not.toHaveBeenCalled();
    await s.bootstrapSession();
    expect(s.getSession().status).toBe("guest");
  });

  it("session expirée côté serveur : bascule en visiteur", async () => {
    document.cookie = "ecl_session=1";
    vi.spyOn(globalThis, "fetch").mockResolvedValue(json(401, { message: "Aucune session ouverte." }));
    await s.bootstrapSession();
    expect(s.getSession().status).toBe("guest");
  });

  it("transforme une coupure réseau en erreur douce", async () => {
    vi.spyOn(globalThis, "fetch").mockRejectedValue(new TypeError("Failed to fetch"));
    await expect(s.api("catalog/teachings")).rejects.toMatchObject({ status: 0, message: expect.stringMatching(/Connexion instable/) });
  });
});
