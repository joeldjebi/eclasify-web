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

  it("sans église : ni mur ni « être contacté » ne sont envoyés", () => {
    const f = { ...emptyPrayerForm(""), text: "Priez pour moi", recipient: "INTERCESSORS" as const, intercessorConsent: true, contactMe: true, contactChannel: "CALL" as const, shareOnWall: true, wallText: "x" };
    const p = prayerPayload(f);
    expect(p).toMatchObject({ toIntercessors: true, intercessorConsent: true, contactMe: false, shareOnWall: false });
    expect(p).not.toHaveProperty("organizationId");
    expect(p).not.toHaveProperty("wallText");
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
