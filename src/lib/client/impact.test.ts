// @vitest-environment jsdom
/** Appels « m'a aidé » à travers le relais du BFF (API simulée : fetch intercepté). */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

function jwt(expInSec: number) {
  const b = (o: object) => btoa(JSON.stringify(o)).replace(/=+$/, "");
  return `${b({ alg: "none" })}.${b({ exp: Math.floor(Date.now() / 1000) + expInSec })}.sig`;
}
const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });

let s: typeof import("./session");
let impact: typeof import("./impact");

beforeEach(async () => {
  vi.resetModules();
  s = await import("./session");
  impact = await import("./impact");
});
afterEach(() => vi.restoreAllMocks());

describe("client de l'impact", () => {
  it("POST /teachings/:id/impact via /api/proxy avec le jeton et le corps du contrat", async () => {
    s.setAccessToken(jwt(600));
    const f = vi.spyOn(globalThis, "fetch").mockResolvedValue(json(201, { helped: true, helpedCount: 3, testimony: { id: "x", status: "PENDING" } }));
    const r = await impact.sendImpact("t1", { reasons: ["CONSOLED"], testimony: "Un message qui m'a consolé ce matin.", anonymous: false });
    expect(r.helpedCount).toBe(3);
    const [url, init] = f.mock.calls[0] as [string, RequestInit];
    expect(url).toBe("/api/proxy/teachings/t1/impact");
    expect(init.method).toBe("POST");
    expect(new Headers(init.headers).get("authorization")).toMatch(/^Bearer /);
    expect(JSON.parse(String(init.body))).toEqual({ reasons: ["CONSOLED"], testimony: "Un message qui m'a consolé ce matin.", anonymous: false });
  });

  it("sans session : 401 sans appel réseau", async () => {
    s.setAccessToken(null);
    const f = vi.spyOn(globalThis, "fetch");
    await expect(impact.removeImpact("t1")).rejects.toMatchObject({ status: 401 });
    expect(f).not.toHaveBeenCalled();
  });

  it("témoignages paginés par curseur et lecture publique de la charte", async () => {
    const f = vi.spyOn(globalThis, "fetch").mockImplementation(async () => json(200, { items: [], nextCursor: null, text: "Charte" }));
    await impact.fetchTestimonies("t1", "abc", 6);
    expect(f.mock.calls[0][0]).toBe("/api/proxy/teachings/t1/testimonies?limit=6&cursor=abc");
    await impact.fetchCharter();
    expect(f.mock.calls[1][0]).toBe("/api/proxy/testimonies/charter");
  });
});
