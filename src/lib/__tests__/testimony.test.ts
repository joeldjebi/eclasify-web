import { describe, expect, it } from "vitest";
import { impactPayload } from "../impact";
import { isProxyAllowed } from "../bff/core";
import {
  baseMime,
  canBeAnonymous,
  consentProblem,
  extensionFor,
  heardPercent,
  MAX_RECORD_SEC,
  promptKey,
  reachedThreshold,
  remainingPercent,
  shouldPrompt,
  waveformBars,
} from "../testimony";

describe("droit de témoigner : 80 % réellement écoutés", () => {
  it("seuil exact et pourcentage entier", () => {
    expect(reachedThreshold(479, 600)).toBe(false);
    expect(reachedThreshold(480, 600)).toBe(true);
    expect(reachedThreshold(500, null)).toBe(false);
    expect(heardPercent(300, 600)).toBe(50);
    expect(heardPercent(900, 600)).toBe(100);
  });

  it("« Encore X % à écouter » ne devient jamais négatif", () => {
    expect(remainingPercent({ listenedPercent: 50, requiredPercent: 80 })).toBe(30);
    expect(remainingPercent({ listenedPercent: 95, requiredPercent: 80 })).toBe(0);
    expect(remainingPercent(null)).toBe(80);
  });

  it("une seule relance par message et par fidèle, pas si le fidèle a déjà témoigné", () => {
    const base = { heardSec: 500, durationSec: 600, alreadyPrompted: false, hasTestimony: false };
    expect(shouldPrompt(base)).toBe(true);
    expect(shouldPrompt({ ...base, alreadyPrompted: true })).toBe(false);
    expect(shouldPrompt({ ...base, hasTestimony: true })).toBe(false);
    expect(shouldPrompt({ ...base, heardSec: 100 })).toBe(false);
    expect(promptKey("u1", "t1")).not.toBe(promptKey("u2", "t1"));
  });
});

describe("voix et vidéo", () => {
  it("limites : 2 min pour la voix, 90 s pour la vidéo", () => {
    expect(MAX_RECORD_SEC).toEqual({ VOICE: 120, VIDEO: 90 });
  });

  it("consentement obligatoire hors écrit ; pas d'anonymat pour la voix ni la vidéo", () => {
    expect(consentProblem("VOICE", false)).toBe(true);
    expect(consentProblem("VIDEO", true)).toBe(false);
    expect(consentProblem("TEXT", false)).toBe(false);
    expect(canBeAnonymous("TEXT")).toBe(true);
    expect(canBeAnonymous("VOICE")).toBe(false);
    expect(canBeAnonymous("VIDEO")).toBe(false);
  });

  it("corps envoyé : la voix porte le consentement et jamais « anonymous »", () => {
    const body = impactPayload({ reasons: ["CONSOLED"], testimony: "", anonymous: true, format: "VOICE", mediaId: "m1", consent: true });
    expect(body).toEqual({ reasons: ["CONSOLED"], format: "VOICE", mediaId: "m1", consentMedia: true });
    expect("anonymous" in body).toBe(false);
    const video = impactPayload({ reasons: ["FREED"], testimony: "", anonymous: false, format: "VIDEO", mediaId: "m2", consent: true, attended: true });
    expect(video).toMatchObject({ format: "VIDEO", consentMedia: true, attendedService: true });
  });

  it("voix inchangée : le témoignage n'est pas renvoyé (sinon l'API le supprimerait)", () => {
    expect(impactPayload({ reasons: ["CONSOLED"], testimony: "", anonymous: false, format: "VOICE", keepMedia: true })).toEqual({ reasons: ["CONSOLED"] });
  });

  it("écrit : inchangé, avec « J'étais présent au culte » si choisi", () => {
    expect(impactPayload({ reasons: ["CONSOLED"], testimony: "  Ce message m'a consolé.  ", anonymous: true })).toEqual({
      reasons: ["CONSOLED"],
      testimony: "Ce message m'a consolé.",
      anonymous: true,
    });
    expect(impactPayload({ reasons: ["CONSOLED"], testimony: "Ce message m'a consolé.", anonymous: false, attended: true })).toMatchObject({ attendedService: true });
  });

  it("types d'enregistrement : paramètres de codec retirés, extension adaptée", () => {
    expect(baseMime("audio/webm;codecs=opus")).toBe("audio/webm");
    expect(extensionFor("audio/webm;codecs=opus")).toBe("webm");
    expect(extensionFor("video/mp4")).toBe("mp4");
    expect(extensionFor("audio/mp4")).toBe("m4a");
  });

  it("forme d'onde stable pour un même identifiant", () => {
    const a = waveformBars("media-1", 20);
    expect(a).toHaveLength(20);
    expect(waveformBars("media-1", 20)).toEqual(a);
    expect(waveformBars("media-2", 20)).not.toEqual(a);
    expect(a.every((h) => h >= 0.2 && h <= 1)).toBe(true);
  });
});

describe("relais du navigateur (liste blanche)", () => {
  it("autorise l'éligibilité, l'envoi de médias et les témoignages de série", () => {
    expect(isProxyAllowed("GET", "teachings/abc-123/testimony-eligibility")).toBe(true);
    expect(isProxyAllowed("GET", "series/abc-123/testimony-eligibility")).toBe(true);
    expect(isProxyAllowed("POST", "series/abc-123/testimonies")).toBe(true);
    expect(isProxyAllowed("POST", "testimonies/media")).toBe(true);
    expect(isProxyAllowed("GET", "testimonies/media/abc-123")).toBe(true);
  });

  it("refuse le reste", () => {
    expect(isProxyAllowed("POST", "teachings/abc/testimony-eligibility")).toBe(false);
    expect(isProxyAllowed("DELETE", "testimonies/media")).toBe(false);
    expect(isProxyAllowed("PATCH", "testimonies/abc/moderation")).toBe(false);
    expect(isProxyAllowed("GET", "testimonies/media/../admin")).toBe(false);
  });
});
