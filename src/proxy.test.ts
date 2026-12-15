import { NextRequest } from "next/server";
import { describe, expect, it } from "vitest";
import { proxy } from "./proxy";
import { VISIT_COOKIE, VISIT_HEADER, isVisitSeed } from "./lib/visit-seed";

const req = (cookie?: string) => new NextRequest("https://eclesify.test/accueil", { headers: cookie ? { cookie } : {} });

describe("proxy : graine de visite", () => {
  it("première visite : pose un cookie de session de 30 min avec une graine valide", () => {
    const res = proxy(req());
    const c = res.cookies.get(VISIT_COOKIE);
    expect(isVisitSeed(c?.value)).toBe(true);
    expect(c?.maxAge).toBe(1800);
    expect(c?.httpOnly).toBe(false);
  });

  it("visite en cours : même graine, durée renouvelée", () => {
    const res = proxy(req(`${VISIT_COOKIE}=graine123`));
    expect(res.cookies.get(VISIT_COOKIE)?.value).toBe("graine123");
    expect(res.cookies.get(VISIT_COOKIE)?.maxAge).toBe(1800);
  });

  it("transmet la graine au rendu serveur (en-tête de requête)", () => {
    const res = proxy(req(`${VISIT_COOKIE}=graine123`));
    expect(res.headers.get("x-middleware-request-" + VISIT_HEADER)).toBe("graine123");
  });

  it("deux visites sans cookie ont deux graines différentes", () => {
    const a = proxy(req()).cookies.get(VISIT_COOKIE)?.value;
    const b = proxy(req()).cookies.get(VISIT_COOKIE)?.value;
    expect(a).not.toBe(b);
  });
});
