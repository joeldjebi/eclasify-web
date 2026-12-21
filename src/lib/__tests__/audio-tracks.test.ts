import { describe, expect, it } from "vitest";
import { audioTrackText, audioTracksOf, dubbedHlsUrl, dubbedLangs, dubbedVersions, resolveAudioLang } from "../audio-tracks";
import { hlsUrlFor } from "../client/hls-rules";
import { resolveSubtitleChoice, type SubtitleTrack } from "../subtitles";
import type { Teaching } from "../types";

const dub = { language: "en", label: "English", original: false, dubbed: true, hlsUrl: "https://h/en/video.m3u8", audioHlsUrl: "https://h/en/audio.m3u8" } as const;
const orig = { language: "fr", label: "Français", original: true, dubbed: false, hlsUrl: "https://h/fr/video.m3u8", audioHlsUrl: "https://h/fr/audio.m3u8" } as const;
const t = (over: Partial<Teaching> = {}) =>
  ({ id: "t", mediaKind: "VIDEO", language: "fr", hlsUrl: orig.hlsUrl, audioHlsUrl: orig.audioHlsUrl, audioTracks: [orig, dub], ...over }) as unknown as Teaching;

describe("pistes audio", () => {
  it("absent : l'original seul, construit à partir des liens existants", () => {
    const x = t({ audioTracks: undefined });
    expect(audioTracksOf(x)).toHaveLength(1);
    expect(audioTracksOf(x)[0]).toMatchObject({ language: "fr", original: true, hlsUrl: orig.hlsUrl });
  });
  it("l'original passe toujours en premier", () => {
    expect(audioTracksOf(t({ audioTracks: [dub, orig] })).map((x) => x.language)).toEqual(["fr", "en"]);
  });
  it("résolution : choix mémorisé, sinon langue du site si une piste existe, sinon original", () => {
    expect(resolveAudioLang(t(), "en", null)).toBe("en");
    expect(resolveAudioLang(t(), "fr", null)).toBe("fr");
    expect(resolveAudioLang(t(), "en", "fr")).toBe("fr");
    expect(resolveAudioLang(t(), "fr", "en")).toBe("en");
    expect(resolveAudioLang(t({ audioTracks: undefined }), "en", null)).toBe("fr");
    expect(resolveAudioLang(t({ audioTracks: undefined }), "en", "en")).toBe("fr");
  });
  it("source : piste doublée selon le mode (vidéo / audio seul), sinon original", () => {
    expect(hlsUrlFor(t(), "video", "en")).toBe(dub.hlsUrl);
    expect(hlsUrlFor(t(), "audio", "en")).toBe(dub.audioHlsUrl);
    expect(hlsUrlFor(t(), "video", "fr")).toBe(orig.hlsUrl);
    expect(hlsUrlFor(t(), "audio", "fr")).toBe(orig.audioHlsUrl);
    expect(hlsUrlFor(t(), "video")).toBe(orig.hlsUrl);
    expect(hlsUrlFor(t({ mediaKind: "AUDIO" }), "audio", "en")).toBe(dub.hlsUrl);
    expect(dubbedHlsUrl(t({ audioTracks: undefined }), "video", "en")).toBeNull();
  });
  it("libellés et badge", () => {
    const labels = { original: "(original)", dubbed: "(doublé)", automatic: "(doublage automatique)" };
    expect(audioTrackText(dub, labels)).toBe("English (doublé)");
    expect(audioTrackText({ ...dub, automatic: true }, labels)).toBe("English (doublage automatique)");
    expect(dubbedLangs(t())).toEqual(["en"]);
    expect(dubbedLangs(t({ audioTracks: undefined }))).toEqual([]);
    expect(dubbedVersions(t())).toEqual([{ language: "en", automatic: false }]);
    expect(dubbedVersions(t({ audioTracks: [orig, { ...dub, automatic: true }] }))).toEqual([{ language: "en", automatic: true }]);
  });
  it("sous-titres par défaut : comparés à la langue audio jouée", () => {
    const subs = [{ language: "fr" }, { language: "en" }] as SubtitleTrack[];
    // message FR, fidèle EN : audio original FR → sous-titres EN ; audio doublé EN → désactivés
    expect(resolveSubtitleChoice(subs, "fr", "en", null)).toBe("en");
    expect(resolveSubtitleChoice(subs, "en", "en", null)).toBe("off");
    // choix mémorisé respecté
    expect(resolveSubtitleChoice(subs, "en", "en", "fr")).toBe("fr");
  });
});
