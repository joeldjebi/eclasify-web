import { describe, expect, it } from "vitest";
import en from "../../messages/en.json";
import fr from "../../messages/fr.json";
import { acceptLanguageFor, localeCookieString, negotiateLocale, resolveLocale } from "./config";

/** Toutes les clés (chemins pointés) d'un objet de messages. */
function keys(o: Record<string, unknown>, prefix = ""): string[] {
  return Object.entries(o).flatMap(([k, v]) =>
    v && typeof v === "object" ? keys(v as Record<string, unknown>, `${prefix}${k}.`) : [`${prefix}${k}`],
  );
}

describe("fichiers de messages", () => {
  it("en.json contient toutes les clés de fr.json (et rien de plus)", () => {
    const frKeys = keys(fr);
    const enKeys = new Set(keys(en));
    expect(frKeys.filter((k) => !enKeys.has(k))).toEqual([]);
    expect([...enKeys].filter((k) => !frKeys.includes(k))).toEqual([]);
  });
  it("aucune traduction vide quand le français ne l'est pas", () => {
    const get = (o: unknown, k: string) => k.split(".").reduce<unknown>((a, p) => (a as Record<string, unknown>)?.[p], o);
    const empty = keys(fr).filter((k) => String(get(fr, k)).trim() && !String(get(en, k)).trim());
    expect(empty).toEqual([]);
  });
});

describe("choix de la langue", () => {
  it("cookie, puis Accept-Language (poids q), puis français", () => {
    expect(resolveLocale("en", "fr-FR,fr;q=0.9")).toBe("en");
    expect(resolveLocale("de", "en-US,en;q=0.9")).toBe("en");
    expect(resolveLocale(undefined, "de-DE, en;q=0.5, fr;q=0.8")).toBe("fr");
    expect(resolveLocale(undefined, "de-DE")).toBe("fr");
    expect(resolveLocale(null, null)).toBe("fr");
    expect(negotiateLocale("en-GB;q=0, fr;q=0.1")).toBe("fr");
  });
  it("en-tête envoyé à l'API et cookie posé par le sélecteur", () => {
    expect(acceptLanguageFor("en")).toMatch(/^en\b/);
    expect(acceptLanguageFor("fr")).toMatch(/^fr\b/);
    expect(localeCookieString("en", true)).toBe("NEXT_LOCALE=en; Path=/; Max-Age=31536000; SameSite=Lax; Secure");
  });
});
