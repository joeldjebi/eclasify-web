import { describe, expect, it } from "vitest";
import { isFinished, isQualified, newestProgress, qualifyThresholdSec, resumePosition, shouldSyncNow } from "../playback-rules";

describe("isFinished (95 % ou moins de 5 s restantes)", () => {
  it("suit la règle de l'API", () => {
    expect(isFinished(95, 100)).toBe(true);
    expect(isFinished(94, 100)).toBe(false);
    expect(isFinished(3596, 3600)).toBe(true);
    expect(isFinished(3000, 3600)).toBe(false);
    expect(isFinished(500, null)).toBe(false);
  });
});

describe("resumePosition", () => {
  it("reprend là où l'on s'était arrêté", () => {
    expect(resumePosition(754, 3600)).toBe(754);
  });
  it("repart du début si terminé, trop tôt ou position invalide", () => {
    expect(resumePosition(3590, 3600)).toBe(0);
    expect(resumePosition(3, 3600)).toBe(0);
    expect(resumePosition(null, 3600)).toBe(0);
    expect(resumePosition(4000, null)).toBe(4000);
  });
});

describe("écoute qualifiée (identique à l'API)", () => {
  it("25 % plafonné à 10 min, plancher 30 s", () => {
    expect(qualifyThresholdSec(3600)).toBe(600);
    expect(qualifyThresholdSec(1200)).toBe(300);
    expect(qualifyThresholdSec(90)).toBe(30);
    expect(qualifyThresholdSec(20)).toBe(20);
    expect(qualifyThresholdSec(null)).toBe(600);
    expect(qualifyThresholdSec(101)).toBe(30);
    expect(qualifyThresholdSec(1001)).toBe(251);
  });
  it("isQualified", () => {
    expect(isQualified(29, 90)).toBe(false);
    expect(isQualified(30, 90)).toBe(true);
  });
});

describe("synchronisation", () => {
  it("au plus toutes les 15 s, sauf forçage", () => {
    expect(shouldSyncNow(0, 14_999)).toBe(false);
    expect(shouldSyncNow(0, 15_000)).toBe(true);
    expect(shouldSyncNow(10_000, 10_001, true)).toBe(true);
  });
  it("la position la plus récente l'emporte", () => {
    const a = { positionSec: 10, updatedAt: "2026-12-13T10:00:00Z" };
    const b = { positionSec: 20, updatedAt: "2026-12-13T11:00:00Z" };
    expect(newestProgress(a, b)).toBe(b);
    expect(newestProgress(b, a)).toBe(b);
    expect(newestProgress(null, a)).toBe(a);
    expect(newestProgress(null, null)).toBeNull();
  });
});
