import { describe, expect, it } from "vitest";
import { translatorFor } from "@/i18n/runtime";
import { MESSAGES } from "@/test/intl";
import { ApiError } from "../errors";
import {
  applyRemoved,
  applySaved,
  authorName,
  charterFallback,
  dailyShuffle,
  draftProblem,
  helpedLabel,
  helpedTitle,
  impactErrorMessage,
  impactPayload,
  needIcon,
  reasonBreakdown,
  reasonsShort,
  statusText,
  thanksMessage,
  toggleReason,
  type ImpactSummary,
} from "../impact";

const t = translatorFor(MESSAGES.fr, "fr", "Impact");
const en = translatorFor(MESSAGES.en, "en", "Impact");

describe("impact : libellés", () => {
  it("nom accessible du bouton et titre de section", () => {
    expect(helpedLabel(0, t)).toBe("Ce message m'a aidé");
    expect(helpedLabel(1, t)).toBe("Ce message m'a aidé, 1 personne");
    expect(helpedLabel(14, t)).toBe("Ce message m'a aidé, 14 personnes");
    expect(helpedTitle(1, t)).toBe("Ce message a aidé 1 personne");
    expect(helpedTitle(1250, t)).toBe("Ce message a aidé 1,3 k personnes");
  });
  it("répartition triée, accords au singulier / pluriel, zéros omis", () => {
    const parts = reasonBreakdown({ STRENGTHENED: 8, CONSOLED: 12, FREED: 0, ANSWERED: 1 }, t);
    expect(parts.map((p) => p.text)).toEqual(["12 consolés", "8 fortifiés", "1 réponse trouvée"]);
    expect(reasonBreakdown(null, t)).toEqual([]);
  });
  it("raisons courtes et prénom (« Un fidèle » si anonyme)", () => {
    expect(reasonsShort(["CONSOLED", "MOVED_FORWARD", "INCONNU"], t)).toBe("Consolé · A avancé");
    expect(authorName({ author: { displayName: "Aya" } }, t)).toBe("Aya");
    expect(authorName({ author: { displayName: "  " } }, t)).toBe("Un fidèle");
    expect(authorName({ author: null }, t)).toBe("Un fidèle");
  });
  it("statut de mon témoignage, avec le motif s'il n'est pas retenu", () => {
    expect(statusText({ status: "PENDING" }, t).title).toBe("En relecture");
    expect(statusText({ status: "APPROVED" }, t).title).toBe("Publié");
    expect(statusText({ status: "APPROVED", hidden: true }, t).title).toBe("Mis en retrait");
    const r = statusText({ status: "REJECTED", rejectionReason: "Un nom de personne y figure." }, t);
    expect(r.title).toBe("Non retenu");
    expect(r.detail).toContain("Un nom de personne y figure.");
  });
  it("remerciement chaleureux", () => {
    expect(thanksMessage({ testimony: { id: "x", status: "PENDING" } }, t)).toBe("Votre témoignage sera relu par l'église avant d'être publié.");
    expect(thanksMessage({ testimony: null }, t)).toMatch(/encourage l'église/);
  });
});

describe("impact : en anglais", () => {
  it("libellés, accords et statut", () => {
    expect(helpedLabel(0, en, "en")).toBe("This message helped me");
    expect(helpedLabel(1, en, "en")).toBe("This message helped me, 1 person");
    expect(helpedTitle(1250, en, "en")).toBe("This message helped 1.3K people");
    expect(reasonBreakdown({ CONSOLED: 12, ANSWERED: 1 }, en, "en").map((p) => p.text)).toEqual(["12 comforted", "1 found an answer"]);
    expect(reasonsShort(["CONSOLED", "FREED"], en)).toBe("Comforted · Set free");
    expect(authorName({ author: null }, en)).toBe("Anonymous");
    expect(statusText({ status: "PENDING" }, en).title).toBe("In review");
    expect(draftProblem({ reasons: ["CONSOLED"], testimony: "Too short", anonymous: false }, en)).toMatch(/11 more characters/);
    expect(impactErrorMessage(new ApiError(401), en)).toMatch(/^Sign in/);
  });
});

describe("impact : formulaire", () => {
  it("1 à 3 raisons", () => {
    expect(toggleReason([], "CONSOLED")).toEqual(["CONSOLED"]);
    expect(toggleReason(["CONSOLED"], "CONSOLED")).toEqual([]);
    expect(toggleReason(["CONSOLED", "FREED", "ANSWERED"], "STRENGTHENED")).toEqual(["CONSOLED", "FREED", "ANSWERED"]);
    expect(draftProblem({ reasons: [], testimony: "", anonymous: false }, t)).toMatch(/au moins une raison/);
    expect(draftProblem({ reasons: ["CONSOLED"], testimony: "", anonymous: false }, t)).toBeNull();
  });
  it("témoignage facultatif : 20 à 500 caractères", () => {
    expect(draftProblem({ reasons: ["CONSOLED"], testimony: "Trop court", anonymous: false }, t)).toMatch(/Encore 10 caractères/);
    expect(draftProblem({ reasons: ["CONSOLED"], testimony: "x".repeat(20), anonymous: false }, t)).toBeNull();
    expect(draftProblem({ reasons: ["CONSOLED"], testimony: "x".repeat(501), anonymous: false }, t)).toMatch(/500/);
  });
  it("corps envoyé : témoignage vide → null (l'API retire alors l'ancien), texte nettoyé", () => {
    expect(impactPayload({ reasons: ["FREED"], testimony: "   ", anonymous: true })).toEqual({ reasons: ["FREED"], testimony: null });
    expect(impactPayload({ reasons: ["FREED"], testimony: "  Merci pour ce message, il m'a relevé.  ", anonymous: true })).toEqual({
      reasons: ["FREED"],
      testimony: "Merci pour ce message, il m'a relevé.",
      anonymous: true,
    });
  });
});

describe("impact : erreurs bienveillantes", () => {
  it("401, 403 (équipe de l'église), 429", () => {
    expect(impactErrorMessage(new ApiError(401), t)).toMatch(/Connectez-vous/);
    expect(impactErrorMessage(new ApiError(403, { message: "Forbidden" }), t)).toMatch(/^Vous faites partie de l'équipe de cette église/);
    expect(impactErrorMessage(new ApiError(429), t)).toMatch(/merci/i);
    expect(impactErrorMessage(new ApiError(500), t)).toMatch(/contretemps/);
  });
});

describe("impact : résumé mis à jour", () => {
  const base: ImpactSummary = { helpedCount: 3, reasons: { CONSOLED: 2, FREED: 1 }, mine: null };
  it("après l'envoi puis la modification, puis le retrait", () => {
    const sent = applySaved(
      base,
      { helped: true, helpedCount: 4, testimony: { id: "t1", status: "PENDING" } },
      { reasons: ["CONSOLED", "STRENGTHENED"], testimony: "Ce message m'a consolé après un deuil.", anonymous: true },
    );
    expect(sent.helpedCount).toBe(4);
    expect(sent.reasons).toEqual({ CONSOLED: 3, FREED: 1, STRENGTHENED: 1 });
    expect(sent.mine?.testimony).toMatchObject({ id: "t1", status: "PENDING", anonymous: true });
    const edited = applySaved(sent, { helped: true, helpedCount: 4, testimony: null }, { reasons: ["FREED"], testimony: "", anonymous: false });
    expect(edited.reasons).toEqual({ CONSOLED: 2, FREED: 2, STRENGTHENED: 0 });
    expect(edited.mine).toEqual({ reasons: ["FREED"], testimony: null });
    const removed = applyRemoved(edited, { helped: false, helpedCount: 3 });
    expect(removed).toEqual({ helpedCount: 3, reasons: { CONSOLED: 2, FREED: 1, STRENGTHENED: 0 }, mine: null });
  });
});

describe("accueil : besoins et églises du jour", () => {
  it("icônes des besoins avec repli générique", () => {
    expect(needIcon("heart")).toBe("heart");
    expect(needIcon("hand")).toBe("handHeart");
    expect(needIcon("wallet")).toBe("wallet");
    expect(needIcon("inconnue")).toBe("sparkles");
    expect(needIcon(null)).toBe("sparkles");
  });
  it("mélange déterministe par jour, sans perte ni doublon", () => {
    const list = Array.from({ length: 30 }, (_, i) => i);
    const a = dailyShuffle(list, "eglises-2026-12-15");
    expect(dailyShuffle(list, "eglises-2026-12-15")).toEqual(a);
    expect([...a].sort((x, y) => x - y)).toEqual(list);
    expect(a).not.toEqual(list);
    expect(dailyShuffle(list, "eglises-2026-12-16")).not.toEqual(a);
    expect(list[0]).toBe(0); // la liste d'origine n'est pas modifiée
  });
  it("charte de repli disponible", () => {
    expect(charterFallback(t)).toMatch(/relit chaque témoignage/);
  });
});
