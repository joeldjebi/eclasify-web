import { describe, expect, it } from "vitest";
import { safeNext } from "../safe-next";
import { amountProblem, demoReference, sortMethods } from "../seed";

describe("semence", () => {
  const ci = { minAmount: "100", maxAmount: "1000000" };
  it("valide le montant avec des messages doux", () => {
    expect(amountProblem(1000, ci)).toBeNull();
    expect(amountProblem(50, ci)).toMatch(/minimum/);
    expect(amountProblem(2_000_000, ci)).toMatch(/maximum/);
    expect(amountProblem(0, ci)).toBe("Choisissez un montant.");
  });
  it("place le mobile money avant la carte", () => {
    const sorted = sortMethods([
      { code: "CARD", name: "Carte", type: "CARD" },
      { code: "WAVE", name: "Wave", type: "MOBILE_MONEY" },
      { code: "ORANGE_MONEY", name: "Orange Money", type: "MOBILE_MONEY" },
    ]);
    expect(sorted.map((m) => m.code)).toEqual(["ORANGE_MONEY", "WAVE", "CARD"]);
  });
  it("génère une référence lisible", () => {
    expect(demoReference(() => 0)).toBe("ECL-AAAA-AAAA");
    expect(demoReference()).toMatch(/^ECL-[A-Z2-9]{4}-[A-Z2-9]{4}$/);
  });
});

describe("safeNext (pas de redirection ouverte)", () => {
  it("n'accepte que des chemins internes", () => {
    expect(safeNext("/t/abc")).toBe("/t/abc");
    expect(safeNext("https://evil.com")).toBe("/accueil");
    expect(safeNext("//evil.com")).toBe("/accueil");
    expect(safeNext("/\\evil.com")).toBe("/accueil");
    expect(safeNext("/connexion?next=/x")).toBe("/accueil");
    expect(safeNext(null)).toBe("/accueil");
  });
});
