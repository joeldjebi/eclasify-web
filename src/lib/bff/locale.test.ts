import { NextRequest } from "next/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { GET as proxyGet } from "@/app/api/proxy/[...path]/route";
import { POST as verify } from "@/app/api/auth/otp/verify/route";
import { forwardHeaders, requestLocaleOf } from "./core";

const SITE = "https://front.3virgules.online";

function req(path: string, init: { method?: string; cookie?: string; lang?: string; body?: unknown } = {}) {
  const headers: Record<string, string> = { host: "front.3virgules.online", "x-forwarded-proto": "https", origin: SITE, "content-type": "application/json" };
  if (init.cookie) headers.cookie = init.cookie;
  if (init.lang) headers["accept-language"] = init.lang;
  return new NextRequest(`${SITE}${path}`, { method: init.method ?? "GET", headers, body: init.body === undefined ? undefined : JSON.stringify(init.body) });
}

afterEach(() => vi.restoreAllMocks());

describe("BFF : langue transmise à l'API", () => {
  it("la langue choisie (cookie) l'emporte sur celle du navigateur", () => {
    const h = new Headers({ cookie: "ecl_session=1; NEXT_LOCALE=en", "accept-language": "fr-FR,fr;q=0.9" });
    expect(requestLocaleOf(h)).toBe("en");
    expect(forwardHeaders(h).get("accept-language")).toMatch(/^en\b/);
  });
  it("sans cookie : la langue du navigateur, sinon le français", () => {
    expect(forwardHeaders(new Headers({ "accept-language": "en-US,en;q=0.9" })).get("accept-language")).toMatch(/^en\b/);
    expect(forwardHeaders(new Headers()).get("accept-language")).toMatch(/^fr\b/);
  });
  it("le relais /api/proxy envoie Accept-Language et garde les paramètres (?language=en)", async () => {
    const f = vi.spyOn(globalThis, "fetch").mockResolvedValue(new Response("{}", { status: 200, headers: { "content-type": "application/json" } }));
    const res = await proxyGet(req("/api/proxy/catalog/teachings?language=en", { cookie: "NEXT_LOCALE=en" }), {
      params: Promise.resolve({ path: ["catalog", "teachings"] }),
    });
    expect(res.status).toBe(200);
    const [url, init] = f.mock.calls[0] as [string, RequestInit];
    expect(url).toMatch(/\/catalog\/teachings\?language=en$/);
    expect(new Headers(init.headers).get("accept-language")).toMatch(/^en\b/);
  });
  it("PATCH auth/me (langue du compte) reste dans la liste blanche", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(new Response("{}", { status: 200 }));
    const res = await proxyGet(req("/api/proxy/auth/me", { method: "PATCH", body: { locale: "en" } }), {
      params: Promise.resolve({ path: ["auth", "me"] }),
    });
    expect(res.status).toBe(200);
  });
  it("les messages propres au BFF suivent la langue de la requête", async () => {
    const f = vi.spyOn(globalThis, "fetch");
    const enRes = await verify(req("/api/auth/otp/verify", { method: "POST", cookie: "NEXT_LOCALE=en", body: {} }));
    expect((await enRes.json()).message).toBe("Enter the code we sent you by text message.");
    const frRes = await verify(req("/api/auth/otp/verify", { method: "POST", body: {} }));
    expect((await frRes.json()).message).toBe("Saisissez le code reçu par SMS.");
    const notAllowed = await proxyGet(req("/api/proxy/admin/users", { lang: "en-US" }), { params: Promise.resolve({ path: ["admin", "users"] }) });
    expect((await notAllowed.json()).message).toBe("This content isn't available.");
    expect(f).not.toHaveBeenCalled();
  });
});
