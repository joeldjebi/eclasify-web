import { describe, expect, it } from "vitest";
import type { OrganizationCard, PreacherCard } from "@/lib/types";
import { buildCommunity, flagEmoji, mainCity } from "./communityData";

const org = (id: string, iso2: string | null, followerCount = 0, verified = true): OrganizationCard => ({
  id,
  name: `Église ${id}`,
  slug: id,
  acronym: null,
  logoUrl: null,
  description: null,
  country: iso2 ? { iso2, name: `Pays ${iso2}` } : undefined,
  followerCount,
  followedByMe: false,
  verified,
});

const preacher = (id: string, verifiedChurch: boolean, followerCount = 0): PreacherCard => ({
  id,
  firstName: null,
  lastName: null,
  name: `Pasteur ${id}`,
  title: null,
  avatarUrl: null,
  bio: null,
  churches: [{ id: "c", name: "C", slug: "c", acronym: null, logoUrl: null, verified: verifiedChurch }],
  followerCount,
  followedByMe: false,
  teachingCount: 1,
});

describe("flagEmoji", () => {
  it("convertit un code ISO en drapeau", () => {
    expect(flagEmoji("ci")).toBe("🇨🇮");
    expect(flagEmoji("X")).toBe("");
  });
});

describe("mainCity", () => {
  it("préfère la ville du siège", () => {
    expect(mainCity([{ city: "Bouaké", parentId: "a" }, { city: "Abidjan", parentId: null }])).toBe("Abidjan");
    expect(mainCity([{ city: null, parentId: null }, { city: "Dakar", parentId: "x" }])).toBe("Dakar");
    expect(mainCity([])).toBeNull();
  });
});

describe("buildCommunity", () => {
  it("regroupe les pays, ignore les églises non vérifiées et masque les petits compteurs", () => {
    const c = buildCommunity({
      orgs: [org("a", "CI", 5), org("b", "CI", 9), org("c", "SN"), org("d", "BJ", 0, false)],
      preachers: [preacher("p1", true), preacher("p2", false)],
      countries: [{ iso2: "CI", name: "Côte d'Ivoire", flag: "🇨🇮" } as never],
      cities: { b: "Abidjan" },
    });
    expect(c.churchCount).toBe(3);
    expect(c.preacherCount).toBe(1);
    expect(c.countries.map((x) => [x.iso2, x.churches])).toEqual([
      ["CI", 2],
      ["SN", 1],
    ]);
    expect(c.countries[0].name).toBe("Côte d'Ivoire");
    expect(c.churches[0].org.id).toBe("b");
    expect(c.churches[0].city).toBe("Abidjan");
    expect(c.showStats).toBe(false);
  });

  it("affiche les compteurs quand ils sont parlants et garde le total de l'API", () => {
    const orgs = ["CI", "SN", "BJ", "TG", "CM", "GA"].map((iso, i) => org(`o${i}`, iso));
    const c = buildCommunity({ orgs, orgTotal: 140, preachers: [], countries: null });
    expect(c.churchCount).toBe(140);
    expect(c.showStats).toBe(true);
  });
});

describe("buildCommunity : tri selon la langue", () => {
  it("trie les noms avec la langue de l'interface", () => {
    const orgs = [org("b", "CI"), org("a", "CI")].map((o, i) => ({ ...o, name: i === 0 ? "Église Zoé" : "Église Ange" }));
    expect(buildCommunity({ orgs, preachers: [], locale: "en" }).churches.map((c) => c.org.name)).toEqual(["Église Ange", "Église Zoé"]);
  });
});
