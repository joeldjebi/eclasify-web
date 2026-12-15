import { describe, expect, it } from "vitest";
import { setTestLocale } from "@/test/intl";
import { ApiError, friendlyMessage, genericMessage, messageOf, offlineMessage } from "../errors";

const GENERIC_MESSAGE = genericMessage();
const OFFLINE_MESSAGE = offlineMessage();

describe("friendlyMessage", () => {
  it("garde le message métier français de l'API (4xx)", () => {
    expect(friendlyMessage(400, { message: "Le commentaire est vide." })).toBe("Le commentaire est vide.");
    expect(friendlyMessage(400, { message: ["Code invalide."] })).toBe("Code invalide.");
  });
  it("masque tout détail technique", () => {
    expect(friendlyMessage(400, { message: "PrismaClientKnownRequestError at foo.bar" })).not.toMatch(/prisma/i);
    expect(friendlyMessage(500, { message: "TypeError: x is undefined" })).toBe(GENERIC_MESSAGE);
    expect(friendlyMessage(503, {})).toBe(GENERIC_MESSAGE);
  });
  it("adapte les cas connus", () => {
    expect(friendlyMessage(0, {})).toBe(OFFLINE_MESSAGE);
    expect(friendlyMessage(401, { message: "Jeton invalide ou expiré." })).toMatch(/reconnectez-vous/);
    expect(friendlyMessage(429, { retryAfterSec: 42 })).toBe("Patientez 42 s avant de réessayer.");
    expect(friendlyMessage(429, { retryAfterSec: 125 })).toBe("Patientez 3 min avant de réessayer.");
    expect(friendlyMessage(404, {})).toBe("Ce contenu n'est plus disponible.");
  });
});

describe("ApiError / messageOf", () => {
  it("expose retryAfterSec et le code métier", () => {
    const e = new ApiError(429, { retryAfterSec: 30, errorCode: "OTP_COOLDOWN" });
    expect(e.retryAfterSec).toBe(30);
    expect(e.code).toBe("OTP_COOLDOWN");
    expect(messageOf(e)).toMatch(/30 s/);
  });
  it("traduit une coupure réseau et une erreur inconnue", () => {
    expect(messageOf(new TypeError("Failed to fetch"))).toBe(OFFLINE_MESSAGE);
    expect(messageOf(new Error("boom"))).toBe(GENERIC_MESSAGE);
  });
});

describe("messages en anglais", () => {
  it("traduit les messages du site, garde le message métier de l'API (déjà dans la langue demandée)", () => {
    setTestLocale("en");
    expect(friendlyMessage(0, {})).toMatch(/connection is unstable/);
    expect(friendlyMessage(429, { retryAfterSec: 42 })).toBe("Please wait 42 s before trying again.");
    expect(friendlyMessage(404, {})).toBe("This content is no longer available.");
    expect(friendlyMessage(400, { message: "The comment is empty." })).toBe("The comment is empty.");
    expect(messageOf(new Error("boom"))).toMatch(/Something went wrong/);
  });
});
