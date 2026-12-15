import { describe, expect, it } from "vitest";
import { actionLabel, formatAmount, formatClock, formatCount, formatDate, formatDuration, formatRelative, greeting, initials, truncate } from "../format";

describe("formatClock", () => {
  it("affiche minutes:secondes et heures", () => {
    expect(formatClock(0)).toBe("0:00");
    expect(formatClock(75)).toBe("1:15");
    expect(formatClock(3725)).toBe("1:02:05");
    expect(formatClock(NaN)).toBe("0:00");
    expect(formatClock(-4)).toBe("0:00");
  });
});

describe("formatDuration", () => {
  it("donne une durée courte", () => {
    expect(formatDuration(null)).toBe("");
    expect(formatDuration(40)).toBe("40 s");
    expect(formatDuration(90)).toBe("2 min");
    expect(formatDuration(2700)).toBe("45 min");
    expect(formatDuration(3900)).toBe("1 h 05");
    expect(formatDuration(7200)).toBe("2 h");
  });
});

describe("formatCount", () => {
  it("compacte les grands nombres à la française (arrondi, comme l’app)", () => {
    expect(formatCount(0)).toBe("0");
    expect(formatCount(12)).toBe("12");
    expect(formatCount(999)).toBe("999");
    expect(formatCount(1000)).toBe("1 k");
    expect(formatCount(1250)).toBe("1,3 k");
    expect(formatCount(1299)).toBe("1,3 k");
    expect(formatCount(9999)).toBe("10 k");
    expect(formatCount(12000)).toBe("12 k");
    expect(formatCount(12_900)).toBe("12,9 k");
    expect(formatCount(999_999)).toBe("1 M");
    expect(formatCount(1_000_000)).toBe("1 M");
    expect(formatCount(1_200_000)).toBe("1,2 M");
    expect(formatCount(2_500_000)).toBe("2,5 M");
    expect(formatCount(12_345_678)).toBe("12,3 M");
  });

  it("reste robuste face aux valeurs absentes ou invalides", () => {
    expect(formatCount(undefined)).toBe("0");
    expect(formatCount(null)).toBe("0");
    expect(formatCount(-5)).toBe("0");
    expect(formatCount(Number.NaN)).toBe("0");
  });
});

describe("actionLabel", () => {
  it("nomme l'action et accorde le compteur", () => {
    expect(actionLabel("Partager", 0, "partage", "partages")).toBe("Partager");
    expect(actionLabel("Partager", undefined, "partage", "partages")).toBe("Partager");
    expect(actionLabel("Partager", 1, "partage", "partages")).toBe("Partager, 1 partage");
    expect(actionLabel("Partager", 12, "partage", "partages")).toBe("Partager, 12 partages");
    expect(actionLabel("Télécharger", 1, "téléchargement", "téléchargements")).toBe("Télécharger, 1 téléchargement");
    expect(actionLabel("J’aime", 3, "J’aime", "J’aime")).toBe("J’aime, 3 J’aime");
    expect(actionLabel("Partager", 1250, "partage", "partages")).toBe("Partager, 1,3 k partages");
  });
});

describe("formatAmount", () => {
  it("sépare les milliers par des espaces insécables", () => {
    expect(formatAmount(2000)).toBe("2 000 FCFA");
    expect(formatAmount(500)).toBe("500 FCFA");
    expect(formatAmount(1_000_000, "XOF")).toBe("1 000 000 XOF");
  });
});

describe("formatRelative", () => {
  const now = new Date("2026-12-13T12:00:00Z");
  it("formule des dates relatives", () => {
    expect(formatRelative("2026-12-13T11:59:30Z", now)).toBe("maintenant");
    // Intl sépare le nombre et l'unité par une espace insécable
    expect(formatRelative("2026-12-13T11:30:00Z", now).replace(/\s/g, " ")).toBe("il y a 30 min");
    expect(formatRelative("2026-12-12T11:00:00Z", now)).toBe("hier");
    expect(formatRelative("2026-12-03T10:00:00Z", now)).toBe("3 déc.");
    expect(formatRelative("bad", now)).toBe("");
  });
});

describe("divers", () => {
  it("initiales, salutation et troncature", () => {
    expect(initials("Grâce Bamba")).toBe("GB");
    expect(initials("")).toBe("E");
    expect(greeting(new Date(2026, 0, 1, 9))).toBe("morning");
    expect(greeting(new Date(2026, 0, 1, 14))).toBe("afternoon");
    expect(greeting(new Date(2026, 0, 1, 19))).toBe("evening");
    expect(truncate("un deux trois quatre", 12)).toBe("un deux…");
  });
});

describe("formats en anglais (Intl)", () => {
  const now = new Date("2026-12-13T12:00:00Z");
  it("dates relatives et dates", () => {
    expect(formatRelative("2026-12-13T11:59:30Z", now, "en")).toBe("now");
    expect(formatRelative("2026-12-13T11:30:00Z", now, "en")).toBe("30 minutes ago");
    expect(formatRelative("2026-12-12T11:00:00Z", now, "en")).toBe("yesterday");
    expect(formatRelative("2026-12-10T11:00:00Z", now, "en")).toBe("3 days ago");
    expect(formatRelative("2026-12-03T10:00:00Z", now, "en")).toBe("Dec 3");
    expect(formatRelative("2025-12-03T10:00:00Z", now, "en")).toBe("Dec 3, 2025");
    expect(formatDate("2026-12-03T10:00:00Z", "en")).toBe("December 3, 2026");
    expect(formatDate("2026-12-03T10:00:00Z", "fr")).toBe("3 décembre 2026");
  });
  it("nombres, montants, durées", () => {
    expect(formatCount(1250, "en")).toBe("1.3K");
    expect(formatCount(2_500_000, "en")).toBe("2.5M");
    expect(formatAmount(2000, "FCFA", "en")).toBe("2,000\u00a0FCFA");
    expect(formatDuration(3900, "en")).toBe("1 hr 5 min");
    expect(formatDuration(40, "en")).toBe("40 sec");
    expect(actionLabel("Share", 1, "share", "shares", "en")).toBe("Share, 1 share");
    expect(actionLabel("Share", 12, "share", "shares", "en")).toBe("Share, 12 shares");
  });
});
