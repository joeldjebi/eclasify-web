import { describe, expect, it } from "vitest";
import {
  emptyPrayerForm,
  prayerPayload,
  validatePrayer,
  wallPrefill,
  WALL_TEXT_MAX,
  withAnonymous,
  withContact,
  withText,
  withWall,
} from "../prayer";

const base = () => ({ ...emptyPrayerForm("org-1"), text: "Priez pour ma famille" });

describe("formulaire de demande de prière", () => {
  it("exige une église et un texte, et limite le texte à 500 caractères", () => {
    expect(validatePrayer(emptyPrayerForm())).toBe("churchRequired");
    expect(validatePrayer(emptyPrayerForm("o"))).toBe("textRequired");
    expect(validatePrayer({ ...base(), text: "x".repeat(501) })).toBe("textTooLong");
    expect(validatePrayer(base())).toBeNull();
  });

  it("« anonyme » désactive « recontactez-moi » et n'envoie jamais contactMe", () => {
    const withContactOn = withContact(base(), true);
    expect(withContactOn.contactMe).toBe(true);
    expect(withContactOn.contactChannel).toBe("CALL");
    const anon = withAnonymous(withContactOn, true);
    expect(anon.contactMe).toBe(false);
    expect(anon.contactChannel).toBe("");
    // Impossible de le réactiver en mode anonyme
    expect(withContact(anon, true).contactMe).toBe(false);
    const payload = prayerPayload(anon);
    expect(payload.anonymous).toBe(true);
    expect(payload.contactMe).toBe(false);
    expect("contactChannel" in payload).toBe(false);
  });

  it("recontactez-moi exige un canal et l'envoie", () => {
    const f = { ...base(), contactMe: true, contactChannel: "" as const };
    expect(validatePrayer(f)).toBe("channelRequired");
    const ok = { ...f, contactChannel: "WHATSAPP" as const };
    expect(validatePrayer(ok)).toBeNull();
    expect(prayerPayload(ok)).toMatchObject({ contactMe: true, contactChannel: "WHATSAPP" });
  });

  it("la version publique est pré-remplie, suit le texte puis se modifie librement (280 caractères)", () => {
    let f = withWall(base(), true);
    expect(f.wallText).toBe("Priez pour ma famille");
    f = withText(f, "Priez pour ma famille et mon travail");
    expect(f.wallText).toBe("Priez pour ma famille et mon travail");
    f = { ...f, wallText: "Ma version", wallEdited: true };
    f = withText(f, "Un tout autre texte privé");
    expect(f.wallText).toBe("Ma version");
    expect(prayerPayload(f)).toMatchObject({ shareOnWall: true, wallText: "Ma version" });
    expect(validatePrayer({ ...f, wallText: "x".repeat(WALL_TEXT_MAX + 1) })).toBe("wallTooLong");
    expect(validatePrayer({ ...f, wallText: "  " })).toBe("wallRequired");
  });

  it("coupe un long texte sur une limite de mot", () => {
    const long = "mot ".repeat(200);
    const cut = wallPrefill(long);
    expect(cut.length).toBeLessThanOrEqual(WALL_TEXT_MAX);
    expect(cut.endsWith("…")).toBe(true);
  });

  it("ne publie rien sur le mur par défaut", () => {
    const payload = prayerPayload(base());
    expect(payload.shareOnWall).toBe(false);
    expect("wallText" in payload).toBe(false);
    expect(payload.needSlug).toBeNull();
  });
});
