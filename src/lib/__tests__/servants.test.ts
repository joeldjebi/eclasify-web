import { describe, expect, it } from "vitest";
import {
  directoryHref,
  emptyServantForm,
  identityNeeded,
  needsReview,
  parseTypeSlug,
  SERVANT_ICONS,
  servantCreatePayload,
  servantIcon,
  servantUpdatePayload,
  validateServant,
  type MyServant,
} from "../servants";

const mine = (patch: Partial<MyServant> = {}): MyServant => ({
  id: "s1", slug: "prophete-jean-k", type: { id: "t-prophete", slug: "prophete", name: "Prophète", namePlural: "Prophètes", iconKey: "flame" },
  displayName: "Prophète Jean K.", bio: "Bio", photoUrl: null, city: "Abidjan", links: { facebook: "https://facebook.com/jean" }, country: { iso2: "CI", name: "Côte d'Ivoire" },
  status: "VERIFIED", verificationNote: null, suspensionReason: null, church: null, canRequestReactivation: false, reactivationRequestedAt: null, verifiedAt: null, suspendedAt: null,
  profileUpdatedAt: null, createdAt: "2026-12-01T00:00:00Z", identity: { status: "VERIFIED", source: "SERVANT", note: null }, stats: { followers: 3 }, ...patch,
});

const filled = () => ({ ...emptyServantForm(), typeId: "t-pasteur", displayName: "Pasteur Paul", noChurch: true });

describe("icônes des types", () => {
  it("reconnaît les huit clés de l'API et se replie sur une icône par défaut", () => {
    expect(Object.keys(SERVANT_ICONS).sort()).toEqual(["book", "cross", "dove", "flame", "hands", "mic", "music", "star"]);
    expect(servantIcon("flame")).toBe("flame");
    expect(servantIcon(" BOOK ")).toBe("library");
    expect(servantIcon("inconnue")).toBe("user");
    expect(servantIcon(null)).toBe("user");
  });
});

describe("annuaire", () => {
  it("construit l'adresse des filtres (« Tous » sans paramètre)", () => {
    expect(directoryHref({})).toBe("/serviteurs");
    expect(directoryHref({ type: "prophete" })).toBe("/serviteurs?type=prophete");
    expect(directoryHref({ type: "prophete", q: "jean" })).toBe("/serviteurs?type=prophete&q=jean");
  });
  it("n'accepte qu'un slug de type plausible", () => {
    expect(parseTypeSlug("prophete")).toBe("prophete");
    expect(parseTypeSlug("../admin")).toBe("");
    expect(parseTypeSlug(undefined)).toBe("");
  });
});

describe("demande de serviteur", () => {
  it("exige type, nom et déclaration sur l'honneur", () => {
    expect(validateServant({ ...filled(), typeId: "" }, true)).toBe("typeRequired");
    expect(validateServant({ ...filled(), displayName: " P " }, true)).toBe("nameRequired");
    expect(validateServant({ ...filled(), noChurch: false }, true)).toBe("declarationRequired");
    expect(validateServant(filled(), true)).toBeNull();
  });
  it("refuse une présentation trop longue, une photo ou un lien non https", () => {
    expect(validateServant({ ...filled(), bio: "x".repeat(1001) }, true)).toBe("bioTooLong");
    expect(validateServant({ ...filled(), photoUrl: "http://x.test/a.jpg" }, true)).toBe("photoInvalid");
    const f = filled();
    expect(validateServant({ ...f, links: { ...f.links, website: "javascript:alert(1)" } }, true)).toBe("linkInvalid");
  });
  it("la modification n'exige pas de nouvelle déclaration", () => {
    expect(validateServant({ ...filled(), noChurch: false }, false)).toBeNull();
  });
  it("corps de la demande : noChurch vrai, champs vides absents, liens nettoyés", () => {
    const f = { ...filled(), bio: " Bio ", city: "Bouaké", links: { ...filled().links, facebook: " https://facebook.com/paul " } };
    expect(servantCreatePayload(f)).toEqual({ typeId: "t-pasteur", displayName: "Pasteur Paul", bio: "Bio", city: "Bouaké", links: { facebook: "https://facebook.com/paul" }, noChurch: true });
  });
});

describe("modification du profil", () => {
  it("n'envoie le nom et le type que s'ils changent, et prévient qu'il y aura une revérification", () => {
    const p = mine();
    const same = emptyServantForm(p);
    expect(servantUpdatePayload(same, p)).toEqual({ bio: "Bio", photoUrl: null, city: "Abidjan", links: { facebook: "https://facebook.com/jean" } });
    expect(needsReview(same, p)).toBe(false);
    const renamed = { ...same, displayName: "Jean Kouassi" };
    expect(servantUpdatePayload(renamed, p)).toMatchObject({ displayName: "Jean Kouassi" });
    expect(servantUpdatePayload(renamed, p)).not.toHaveProperty("typeId");
    expect(needsReview(renamed, p)).toBe(true);
    expect(needsReview({ ...same, typeId: "t-pasteur" }, p)).toBe(true);
  });
  it("l'identité est à envoyer seulement si absente ou refusée", () => {
    expect(identityNeeded(mine({ identity: { status: null, source: null, note: null } }))).toBe(true);
    expect(identityNeeded(mine({ identity: { status: "REJECTED", source: "SERVANT", note: "Floue" } }))).toBe(true);
    expect(identityNeeded(mine({ identity: { status: "PENDING", source: "SERVANT", note: null } }))).toBe(false);
    expect(identityNeeded(mine({ identity: { status: "VERIFIED", source: "INTERCESSOR", note: null } }))).toBe(false);
  });
});
