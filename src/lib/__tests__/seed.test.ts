import { describe, expect, it } from "vitest";
import { translatorFor } from "@/i18n/runtime";
import { MESSAGES } from "@/test/intl";
import { safeNext } from "../safe-next";
import { amountProblem, demoReference, sortMethods, teachingSeedTarget } from "../seed";
import type { Teaching } from "../types";

const t = translatorFor(MESSAGES.fr, "fr", "Seed");
const en = translatorFor(MESSAGES.en, "en", "Seed");

describe("semence", () => {
  const ci = { minAmount: "100", maxAmount: "1000000" };
  it("valide le montant avec des messages doux", () => {
    expect(amountProblem(1000, ci, t)).toBeNull();
    expect(amountProblem(50, ci, t)).toMatch(/minimum/);
    expect(amountProblem(2_000_000, ci, t)).toBe("Le montant maximum est de 1\u202f000\u202f000\u00a0FCFA.");
    expect(amountProblem(0, ci, t)).toBe("Choisissez un montant.");
  });
  it("en anglais : messages et montants au format anglais", () => {
    expect(amountProblem(50, ci, en, "FCFA", "en")).toBe("The minimum amount is 100\u00a0FCFA.");
    expect(amountProblem(2_000_000, ci, en, "FCFA", "en")).toBe("The maximum amount is 1,000,000\u00a0FCFA.");
    expect(amountProblem(0, ci, en, "FCFA", "en")).toBe("Choose an amount.");
  });
  it("cible d'un message : clés de libellés traduites par SeedFlow", () => {
    const target = teachingSeedTarget({ id: "m1", title: "Grâce", coverUrl: null, branch: { organization: { name: "Église" } } } as unknown as Teaching);
    expect(target).toMatchObject({ kicker: "kickerTeaching", backLabel: "backTeaching", backHref: "/t/m1" });
    expect(t(target.kicker)).toBe("Semer pour ce message");
    expect(en(target.kicker)).toBe("Sow a seed for this message");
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
