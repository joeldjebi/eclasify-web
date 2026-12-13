import { describe, expect, it } from "vitest";
import { formatAmount, formatClock, formatCount, formatDuration, formatRelative, greeting, initials, truncate } from "../format";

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
  it("compacte les grands nombres à la française", () => {
    expect(formatCount(950)).toBe("950");
    expect(formatCount(1250)).toBe("1,3 k");
    expect(formatCount(12000)).toBe("12 k");
    expect(formatCount(2_500_000)).toBe("2,5 M");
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
    expect(formatRelative("2026-12-13T11:59:30Z", now)).toBe("à l'instant");
    expect(formatRelative("2026-12-13T11:30:00Z", now)).toBe("il y a 30 min");
    expect(formatRelative("2026-12-12T11:00:00Z", now)).toBe("hier");
    expect(formatRelative("2026-12-03T10:00:00Z", now)).toBe("3 déc.");
    expect(formatRelative("bad", now)).toBe("");
  });
});

describe("divers", () => {
  it("initiales, salutation et troncature", () => {
    expect(initials("Grâce Bamba")).toBe("GB");
    expect(initials("")).toBe("E");
    expect(greeting(new Date(2026, 0, 1, 9))).toBe("Bonjour");
    expect(greeting(new Date(2026, 0, 1, 19))).toBe("Bonsoir");
    expect(truncate("un deux trois quatre", 12)).toBe("un deux…");
  });
});
