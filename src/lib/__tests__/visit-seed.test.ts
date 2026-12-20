import { describe, expect, it } from "vitest";
import { dailyShuffle } from "../impact";
import { withoutSeen } from "../rows";
import { isVisitSeed, newVisitSeed, resolveVisitSeed, rotateBySeed, shuffleBySeed, seedFromCookieString, subSeed, VISIT_COOKIE, VISIT_IDLE_MS, VISIT_MAX_AGE_S } from "../visit-seed";

describe("graine de visite", () => {
  it("est au format attendu par l'API (seed : 1 à 64 lettres, chiffres, - et _)", () => {
    for (let i = 0; i < 20; i++) expect(newVisitSeed()).toMatch(/^[a-z0-9]{12}$/);
    expect(isVisitSeed("abc_DEF-123")).toBe(true);
    expect(isVisitSeed("pas de espaces")).toBe(false);
    expect(isVisitSeed("x".repeat(65))).toBe(false);
    expect(isVisitSeed(undefined)).toBe(false);
  });

  it("reste la même pendant la visite (cookie valide), change sinon", () => {
    expect(resolveVisitSeed("abcDEF123456")).toEqual({ seed: "abcDEF123456", isNew: false });
    const fresh = resolveVisitSeed(undefined, () => 0.5);
    expect(fresh.isNew).toBe(true);
    expect(isVisitSeed(fresh.seed)).toBe(true);
    // Cookie falsifié : jamais transmis à l'API
    expect(resolveVisitSeed("<script>").isNew).toBe(true);
  });

  it("deux visites tirent deux graines différentes", () => {
    expect(newVisitSeed(() => 0.1)).not.toBe(newVisitSeed(() => 0.9));
  });

  it("expire après 30 minutes d'inactivité (cookie glissant)", () => {
    expect(VISIT_IDLE_MS).toBe(30 * 60 * 1000);
    expect(VISIT_MAX_AGE_S).toBe(1800);
  });

  it("se lit dans document.cookie", () => {
    expect(seedFromCookieString(`a=1; ${VISIT_COOKIE}=graine42; b=2`)).toBe("graine42");
    expect(seedFromCookieString("a=1")).toBeNull();
    expect(seedFromCookieString(`${VISIT_COOKIE}=bad value!`)).toBeNull();
  });

  it("sous-graine : propre à chaque liste, dans les 64 caractères de l'API", () => {
    expect(subSeed("abc", "courts")).toBe("abc-courts");
    expect(subSeed("abc", "courts")).not.toBe(subSeed("abc", "eglises"));
    expect(subSeed("a".repeat(60), "x".repeat(30)).length).toBe(64);
    expect(isVisitSeed(subSeed(newVisitSeed(), "pasteurs"))).toBe(true);
  });
});

describe("ordre aléatoire local", () => {
  const items = Array.from({ length: 30 }, (_, i) => ({ id: `m${i}` }));
  it("même graine, même ordre ; autre graine, autre ordre ; rien n'est perdu", () => {
    const a = dailyShuffle(items, "v1");
    expect(a).toEqual(dailyShuffle(items, "v1"));
    expect(a.map((x) => x.id)).not.toEqual(dailyShuffle(items, "v2").map((x) => x.id));
    expect([...a].sort((x, y) => x.id.localeCompare(y.id))).toEqual([...items].sort((x, y) => x.id.localeCompare(y.id)));
  });

  it("« À la une » : l'ordre choisi est conservé, seul le premier change", () => {
    const heroes = ["a", "b", "c", "d", "e"];
    const r = rotateBySeed(heroes, "v1");
    expect(r).toEqual(rotateBySeed(heroes, "v1"));
    expect([...r, ...r].join("")).toContain(heroes.join(""));
    const firsts = new Set(Array.from({ length: 40 }, (_, i) => rotateBySeed(heroes, `g${i}`)[0]));
    expect(firsts.size).toBeGreaterThan(1);
    expect(rotateBySeed(["a"], "x")).toEqual(["a"]);
    expect(rotateBySeed([], "x")).toEqual([]);
  });
});

describe("rangées voisines sans doublon", () => {
  const row = (ids: string[]) => ids.map((id) => ({ id }));
  it("écarte les messages déjà montrés dans la rangée voisine", () => {
    expect(withoutSeen(row(["a", "b", "c", "d"]), ["a", "b"], 2).map((x) => x.id)).toEqual(["c", "d"]);
  });
  it("garde la rangée telle quelle s'il n'en resterait pas assez", () => {
    expect(withoutSeen(row(["a", "b", "c"]), ["a", "b"], 3).map((x) => x.id)).toEqual(["a", "b", "c"]);
  });
});

describe("« Pour ce que vous vivez » : thèmes mélangés par visite", () => {
  const items = Array.from({ length: 12 }, (_, i) => `t${i}`);
  it("même graine : même ordre ; autre graine : autre ordre ; aucun thème perdu", () => {
    expect(shuffleBySeed(items, "abc")).toEqual(shuffleBySeed(items, "abc"));
    const orders = new Set(["a", "b", "c", "d", "e", "f"].map((s) => shuffleBySeed(items, s).join(",")));
    expect(orders.size).toBeGreaterThan(1);
    expect([...shuffleBySeed(items, "abc")].sort()).toEqual([...items].sort());
    expect(items[0]).toBe("t0"); // la liste d'origine n'est pas modifiée
    expect(shuffleBySeed([], "x")).toEqual([]);
  });
});
