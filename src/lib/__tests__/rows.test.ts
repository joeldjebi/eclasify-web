import { describe, expect, it } from "vitest";
import { capRow, isShortTeaching, pageCount, parsePage, ROW_MAX } from "../rows";

const list = (n: number) => Array.from({ length: n }, (_, i) => i + 1);

describe("capRow", () => {
  it("10 éléments au plus par rangée", () => {
    expect(ROW_MAX).toBe(10);
    expect(capRow(list(25)).items).toEqual(list(10));
  });

  it("aucune tuile « Voir tout » à 10 éléments ou moins", () => {
    expect(capRow(list(0))).toEqual({ items: [], seeAll: null });
    expect(capRow(list(3)).seeAll).toBeNull();
    expect(capRow(list(10))).toEqual({ items: list(10), seeAll: null });
    expect(capRow(list(10), 10).seeAll).toBeNull();
  });

  it("tuile « Voir tout » dès le 11e élément, total inconnu", () => {
    expect(capRow(list(11))).toEqual({ items: list(10), seeAll: { total: null } });
  });

  it("total connu : affiché, et suffit à déclencher la tuile", () => {
    expect(capRow(list(10), 42)).toEqual({ items: list(10), seeAll: { total: 42 } });
    expect(capRow(list(12), 30).seeAll).toEqual({ total: 30 });
  });

  it("total incohérent ou invalide : on se fie à la liste", () => {
    expect(capRow(list(12), 5).seeAll).toEqual({ total: 12 });
    expect(capRow(list(12), Number.NaN).seeAll).toEqual({ total: null });
    expect(capRow(list(4), -1).seeAll).toBeNull();
    expect(capRow(list(4), null).seeAll).toBeNull();
  });

  it("plafond personnalisé", () => {
    expect(capRow(list(6), undefined, 5)).toEqual({ items: list(5), seeAll: { total: null } });
  });
});

describe("isShortTeaching", () => {
  it("moins de 10 min, avec média et durée connue", () => {
    expect(isShortTeaching({ mediaKind: "VIDEO", durationSec: 90 })).toBe(true);
    expect(isShortTeaching({ mediaKind: "AUDIO", durationSec: 599 })).toBe(true);
    expect(isShortTeaching({ mediaKind: "AUDIO", durationSec: 600 })).toBe(false);
    expect(isShortTeaching({ mediaKind: "VIDEO", durationSec: null })).toBe(false);
    expect(isShortTeaching({ mediaKind: "VIDEO", durationSec: 0 })).toBe(false);
    expect(isShortTeaching({ mediaKind: null, durationSec: 120 })).toBe(false);
  });
});

describe("pagination", () => {
  it("page lue dans l'URL", () => {
    expect(parsePage(undefined)).toBe(1);
    expect(parsePage("3")).toBe(3);
    expect(parsePage(["2", "5"])).toBe(2);
    expect(parsePage("0")).toBe(1);
    expect(parsePage("-2")).toBe(1);
    expect(parsePage("1.5")).toBe(1);
    expect(parsePage("abc")).toBe(1);
  });
  it("nombre de pages", () => {
    expect(pageCount(0, 24)).toBe(1);
    expect(pageCount(24, 24)).toBe(1);
    expect(pageCount(25, 24)).toBe(2);
  });
});
