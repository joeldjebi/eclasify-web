import { afterEach, describe, expect, it, vi } from "vitest";
import { extractLang, getTeachings } from "../api-server";

afterEach(() => vi.restoreAllMocks());

describe("rendu serveur : langue transmise à l'API", () => {
  it("une langue forcée (lang=) est retirée de l'adresse", () => {
    expect(extractLang("catalog/teachings?limit=100&lang=fr")).toEqual({ url: "catalog/teachings?limit=100", lang: "fr" });
    expect(extractLang("catalog/teachings?lang=en&limit=5")).toEqual({ url: "catalog/teachings?limit=5", lang: "en" });
    expect(extractLang("countries")).toEqual({ url: "countries", lang: null });
  });
  it("envoie Accept-Language (sans paramètre lang que l'API actuelle refuserait) et garde le filtre language", async () => {
    const f = vi.spyOn(globalThis, "fetch").mockResolvedValue(new Response(JSON.stringify({ items: [], total: 0 }), { status: 200 }));
    await getTeachings({ limit: 5, language: "en", lang: "en" });
    const [url, init] = f.mock.calls[0] as [string, RequestInit & { headers: Record<string, string> }];
    expect(url).toMatch(/\/catalog\/teachings\?limit=5&language=en$/);
    expect(init.headers["accept-language"]).toMatch(/^en\b/);
  });
  it("hors requête (build, tests) : français par défaut", async () => {
    const f = vi.spyOn(globalThis, "fetch").mockResolvedValue(new Response("{}", { status: 200 }));
    await getTeachings({ limit: 1 });
    const [url, init] = f.mock.calls[0] as [string, RequestInit & { headers: Record<string, string> }];
    expect(url).not.toMatch(/lang=/);
    expect(init.headers["accept-language"]).toMatch(/^fr\b/);
  });
});
