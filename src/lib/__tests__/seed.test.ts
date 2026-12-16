import { describe, expect, it } from "vitest";
import { translatorFor } from "@/i18n/runtime";
import { MESSAGES } from "@/test/intl";
import { safeNext } from "../safe-next";
import { amountProblem, currentMonthRange, seedOutcome, seedsOfMonth, seedsTotal, teachingSeedTarget } from "../seed";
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
  it("cible : l'API reçoit le message ou le live, jamais l'église", () => {
    const target = teachingSeedTarget({ id: "m1", title: "Grâce", coverUrl: null, branch: { organization: { name: "Église" } } } as unknown as Teaching);
    expect(target.payload).toEqual({ teachingId: "m1" });
  });
  it("résume le statut pour le fidèle", () => {
    expect(seedOutcome("SUCCEEDED")).toBe("success");
    expect(seedOutcome("PENDING")).toBe("pending");
    expect(seedOutcome("INITIATED")).toBe("pending");
    expect(seedOutcome("FAILED")).toBe("failed");
    expect(seedOutcome("EXPIRED")).toBe("failed");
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

describe("Mes semences : mois en cours", () => {
  const now = new Date(2026, 11, 16, 10, 0); // 16 décembre 2026 (heure locale)
  it("borne le mois à l'heure de l'appareil", () => {
    const r = currentMonthRange(now);
    expect(new Date(r.from).getTime()).toBe(new Date(2026, 11, 1).getTime());
    expect(new Date(r.to).getTime()).toBe(new Date(2027, 0, 1).getTime());
  });
  it("ne garde que le mois en cours, et totalise les réussies", () => {
    const items = [
      { id: "a", status: "SUCCEEDED" as const, amount: 1000, createdAt: new Date(2026, 11, 2).toISOString(), paidAt: new Date(2026, 11, 2).toISOString() },
      { id: "b", status: "FAILED" as const, amount: 500, createdAt: new Date(2026, 11, 5).toISOString(), paidAt: null },
      { id: "c", status: "SUCCEEDED" as const, amount: 2000, createdAt: new Date(2026, 10, 30).toISOString(), paidAt: new Date(2026, 10, 30).toISOString() },
    ];
    const month = seedsOfMonth(items, now);
    expect(month.map((x) => x.id)).toEqual(["a", "b"]);
    expect(seedsTotal(month)).toBe(1000);
  });
});
