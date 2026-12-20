import { describe, expect, it } from "vitest";
import { cityOf, commitPayload, commitUpdatePayload, emptyCommitForm, emptyProfileForm, listTimes, profileCreatePayload, profileUpdatePayload, validateCommit, validateProfile } from "../intercession";
import { emptyPrayerForm, prayerPayload, validatePrayer } from "../prayer";

const base = () => ({ ...emptyPrayerForm("org-1"), text: "Priez pour ma famille" });

describe("destinataire de la demande de prière", () => {
  it("église seule : comme avant, toIntercessors=false et pas de consentement envoyé", () => {
    expect(prayerPayload(base())).toMatchObject({ organizationId: "org-1", toIntercessors: false });
    expect(prayerPayload(base())).not.toHaveProperty("intercessorConsent");
  });

  it("intercesseurs : consentement obligatoire", () => {
    const f = { ...base(), recipient: "INTERCESSORS" as const };
    expect(validatePrayer(f)).toBe("consentRequired");
    expect(validatePrayer({ ...f, intercessorConsent: true })).toBeNull();
    expect(validatePrayer({ ...base(), recipient: "BOTH" })).toBe("consentRequired");
  });

  it("église facultative avec les intercesseurs seuls, obligatoire sinon", () => {
    const f = { ...emptyPrayerForm(""), text: "Priez pour moi", recipient: "INTERCESSORS" as const, intercessorConsent: true };
    expect(validatePrayer(f)).toBeNull();
    expect(validatePrayer({ ...f, recipient: "BOTH" })).toBe("churchRequired");
    expect(validatePrayer({ ...f, recipient: "CHURCH" })).toBe("churchRequired");
  });

  it("intercesseurs seuls sans église : le mur est permis (validé par Eclesify), pas « être contacté »", () => {
    const f = { ...emptyPrayerForm(""), text: "Priez pour moi", recipient: "INTERCESSORS" as const, intercessorConsent: true, contactMe: true, contactChannel: "CALL" as const, shareOnWall: true, wallText: "x" };
    const p = prayerPayload(f);
    expect(p).toMatchObject({ toIntercessors: true, intercessorConsent: true, contactMe: false, shareOnWall: true, wallText: "x" });
    expect(p).not.toHaveProperty("organizationId");
    expect(validatePrayer({ ...f, wallText: "" })).toBe("wallRequired");
    // Sans église et sans « Les intercesseurs » : pas de mur
    expect(prayerPayload({ ...f, recipient: "CHURCH" })).toMatchObject({ shareOnWall: false });
  });
});

describe("profil d'intercesseur", () => {
  it("valide le nom, la présentation et la photo https", () => {
    const f = { ...emptyProfileForm(), displayName: "Awa" };
    expect(validateProfile({ ...f, displayName: "A" }, true)).toBe("nameRequired");
    expect(validateProfile({ ...f, bio: "x".repeat(501) }, true)).toBe("bioTooLong");
    expect(validateProfile({ ...f, photoUrl: "http://x.org/a.jpg" }, true)).toBe("photoInvalid");
    expect(validateProfile({ ...f, photoUrl: "https://x.org/a.jpg" }, true)).toBeNull();
    expect(validateProfile({ ...f, displayName: "" }, false)).toBeNull();
  });

  it("corps de la candidature et de la modification", () => {
    const f = { displayName: " Awa ", bio: " Je prie ", photoUrl: "", organizationId: "" };
    expect(profileCreatePayload(f)).toEqual({ displayName: "Awa", bio: "Je prie" });
    expect(profileUpdatePayload({ ...f, photoUrl: "https://x.org/a.jpg" })).toEqual({ bio: "Je prie", photoUrl: "https://x.org/a.jpg" });
  });
});

describe("engagement", () => {
  it("de 1 à 3 heures valides et distinctes, 1 à 40 jours, mot ≤ 280", () => {
    const f = { mode: "DAILY" as const, days: 7, times: ["05:00", "21:00"], note: "" };
    expect(validateCommit(f)).toBeNull();
    expect(validateCommit({ ...f, times: [] })).toBe("timeRequired");
    expect(validateCommit({ ...f, times: ["a", "b", "c", "d"] })).toBe("timeInvalid");
    expect(validateCommit({ ...f, times: ["25:00"] })).toBe("timeInvalid");
    expect(validateCommit({ ...f, times: ["05:00", "05:00"] })).toBe("timeDuplicate");
    expect(validateCommit({ ...f, days: 41 })).toBe("daysRange");
    expect(validateCommit({ ...f, days: 0 })).toBe("daysRange");
    expect(validateCommit({ ...f, note: "x".repeat(281) })).toBe("noteTooLong");
    expect(validateCommit({ ...f, mode: "ONCE", days: 99 })).toBeNull();
  });

  it("corps : days seulement en « Chaque jour », heures triées, note effacée en modification", () => {
    expect(commitPayload({ mode: "ONCE", days: 7, times: ["20:00"], note: "" })).toEqual({ mode: "ONCE", times: ["20:00"] });
    expect(commitPayload({ mode: "DAILY", days: 7, times: ["21:00", "05:00"], note: " Courage " })).toEqual({ mode: "DAILY", days: 7, times: ["05:00", "21:00"], note: "Courage" });
    expect(commitUpdatePayload({ mode: "ONCE", days: 7, times: ["20:00"], note: "" })).toMatchObject({ note: null });
    expect(emptyCommitForm().times).toEqual(["20:00"]);
  });

  it("ville du fuseau et liste d'heures localisée", () => {
    expect(cityOf("Africa/Abidjan")).toBe("Abidjan");
    expect(cityOf("America/Port_of_Spain")).toBe("Port of Spain");
    expect(listTimes(["05:00", "21:00"], "fr")).toBe("05:00 et 21:00");
    expect(listTimes(["05:00", "21:00"], "en")).toBe("05:00 and 21:00");
  });
});

describe("liste blanche du BFF : intercesseurs", () => {
  it("n'autorise que les routes et méthodes prévues", async () => {
    const { isProxyAllowed } = await import("../bff/core");
    for (const [m, p] of [
      ["GET", "me/intercessor"], ["POST", "me/intercessor"], ["PATCH", "me/intercessor"],
      ["GET", "me/prayer-requests/eligibility"], ["DELETE", "me/prayer-requests/abc"], ["GET", "intercession/requests"], ["GET", "intercession/requests/abc"], ["POST", "intercession/requests/abc/commit"],
      ["GET", "intercession/commitments"], ["PATCH", "intercession/commitments/abc"], ["DELETE", "intercession/commitments/abc"],
      ["POST", "intercession/commitments/abc/check-in"], ["POST", "intercessors/abc/report"],
    ]) expect(isProxyAllowed(m, p), `${m} ${p}`).toBe(true);
    for (const [m, p] of [
      ["DELETE", "me/intercessor"], ["POST", "intercession/requests"], ["PUT", "intercession/commitments/abc"],
      ["GET", "admin/intercessors"], ["PATCH", "admin/intercessors/abc/status"], ["GET", "intercessors/abc/report"],
    ]) expect(isProxyAllowed(m, p), `${m} ${p}`).toBe(false);
  });
});

describe("étape 2 : liste blanche et témoignage", () => {
  it("routes du témoignage et de l'annuaire public", async () => {
    const { isProxyAllowed } = await import("../bff/core");
    for (const [m, p] of [["POST", "me/prayer-requests/abc/testimony"], ["PATCH", "me/prayer-requests/abc/testimony"], ["DELETE", "me/prayer-requests/abc/testimony"], ["POST", "prayer-testimonies/abc/report"], ["GET", "intercessors"], ["GET", "intercessors/abc"], ["GET", "intercessors/abc/testimonies"]])
      expect(isProxyAllowed(m, p), `${m} ${p}`).toBe(true);
    expect(isProxyAllowed("DELETE", "intercessors/abc")).toBe(false);
    expect(isProxyAllowed("GET", "prayer-testimonies/abc/report")).toBe(false);
  });

  it("validation du témoignage : facultatif vide, 10 à 1000 caractères", async () => {
    const { validateTestimony } = await import("../prayer");
    const f = { text: "", anonymous: false, thanksNote: "", city: "", publicConsent: false, format: "TEXT" as const };
    expect(validateTestimony(f, true)).toBeNull();
    expect(validateTestimony(f, false)).toBe("textShort");
    expect(validateTestimony({ ...f, text: "x".repeat(1001) }, true)).toBe("textLong");
    expect(validateTestimony({ ...f, text: "x".repeat(20), thanksNote: "y".repeat(281) }, true)).toBe("thanksLong");
  });

  it("note vocale ou vidéo : texte facultatif, jamais anonyme, fichier et consentement envoyés", async () => {
    const { testimonyPayload, validateTestimony } = await import("../prayer");
    const voice = { text: "", anonymous: true, thanksNote: " Merci ", city: "", publicConsent: true, format: "VOICE" as const, mediaId: "m1", consentMedia: true };
    expect(validateTestimony(voice, false)).toBeNull();
    expect(testimonyPayload(voice)).toEqual({ anonymous: false, thanksNote: "Merci", city: null, publicConsent: true, format: "VOICE", mediaId: "m1", consentMedia: true });
    // Modification sans nouvel enregistrement : le fichier joint est gardé
    expect(testimonyPayload({ ...voice, mediaId: undefined })).toEqual({ anonymous: false, thanksNote: "Merci", city: null, publicConsent: true, format: "VOICE" });
    // Ville : nettoyée ; vide, elle est effacée (null)
    expect(testimonyPayload({ ...voice, city: "  Abidjan " }).city).toBe("Abidjan");
    expect(testimonyPayload({ ...voice, format: "TEXT", text: " Dieu a répondu ", anonymous: false })).toMatchObject({ text: "Dieu a répondu", format: "TEXT" });
  });
});

describe("étape 3 : liste blanche, taille et validations", () => {
  it("routes des offrandes, du portefeuille, de l'identité et des retraits", async () => {
    const { isProxyAllowed } = await import("../bff/core");
    for (const [m, p] of [
      ["GET", "me/prayer-requests/abc/offering-quote"], ["POST", "me/prayer-requests/abc/offerings"], ["GET", "me/offerings"], ["GET", "me/offerings/abc"],
      ["GET", "me/intercessor/wallet"], ["GET", "me/intercessor/kyc"], ["POST", "me/intercessor/kyc"], ["POST", "me/intercessor/withdrawals"],
      ["GET", "me/intercessor/withdrawals/quote"], ["DELETE", "me/intercessor/withdrawals/abc"],
    ]) expect(isProxyAllowed(m, p), `${m} ${p}`).toBe(true);
    expect(isProxyAllowed("PATCH", "me/intercessor/kyc")).toBe(false);
    expect(isProxyAllowed("GET", "me/intercessor/withdrawals")).toBe(false);
    expect(isProxyAllowed("POST", "me/offerings")).toBe(false);
  });

  it("montants de l'offrande et issues du paiement", async () => {
    const { offeringAmountProblem, offeringOutcome } = await import("../offering");
    expect(offeringAmountProblem(0)).toBe("choose");
    expect(offeringAmountProblem(50, { min: 100, max: 1000 })).toBe("min");
    expect(offeringAmountProblem(5000, { min: 100, max: 1000 })).toBe("max");
    expect(offeringAmountProblem(500, { min: 100, max: 1000 })).toBeNull();
    expect(offeringOutcome("SUCCEEDED")).toBe("success");
    expect(offeringOutcome("EXPIRED")).toBe("failed");
    expect(offeringOutcome("PENDING")).toBe("pending");
  });
});

describe("programme et historique : liste blanche et heure locale", () => {
  it("routes prayer-log et notifications", async () => {
    const { isProxyAllowed } = await import("../bff/core");
    expect(isProxyAllowed("GET", "me/prayer-requests/abc/prayer-log")).toBe(true);
    expect(isProxyAllowed("PATCH", "me/prayer-requests/abc/notifications")).toBe(true);
    expect(isProxyAllowed("POST", "me/prayer-requests/abc/prayer-log")).toBe(false);
    expect(isProxyAllowed("GET", "me/prayer-requests/abc/notifications")).toBe(false);
  });

  it("describeNextSlot : aujourd'hui, demain, date", async () => {
    const { describeNextSlot } = await import("../prayer");
    const now = new Date(2026, 11, 18, 12, 0);
    expect(describeNextSlot(new Date(2026, 11, 18, 21, 0).toISOString(), now)).toMatchObject({ kind: "today", time: "21:00" });
    expect(describeNextSlot(new Date(2026, 11, 19, 6, 0).toISOString(), now)).toMatchObject({ kind: "tomorrow", time: "06:00" });
    expect(describeNextSlot(new Date(2027, 0, 3, 21, 0).toISOString(), now)?.kind).toBe("date");
    expect(describeNextSlot("n'importe quoi", now)).toBeNull();
  });
});
