import { describe, expect, it } from "vitest";
import { chooseEngine, directUrlFor, effectiveMode, hlsUrlFor, isSafariBrowser, levelPolicy } from "../client/hls-rules";
import type { Teaching } from "../types";

const t = (p: Partial<Teaching>) => p as Teaching;
const SAFARI = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Safari/605.1.15";
const CHROME = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/159.0 Safari/537.36";
const IOS_CHROME = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/159.0 Mobile/15E148 Safari/604.1";

describe("choix du moteur de lecture", () => {
  it("sans hlsUrl : fichier direct", () => {
    expect(chooseEngine({ hlsUrl: null, nativeHls: true, safari: true, hlsJsSupported: true })).toBe("direct");
  });
  it("Safari : HLS natif", () => {
    expect(chooseEngine({ hlsUrl: "x.m3u8", nativeHls: true, safari: true, hlsJsSupported: true })).toBe("native");
  });
  it("ailleurs : hls.js", () => {
    expect(chooseEngine({ hlsUrl: "x.m3u8", nativeHls: false, safari: false, hlsJsSupported: true })).toBe("hlsjs");
    // Chrome Android annonce parfois le natif : on garde hls.js, plus prévisible (niveaux, plafond)
    expect(chooseEngine({ hlsUrl: "x.m3u8", nativeHls: true, safari: false, hlsJsSupported: true })).toBe("hlsjs");
  });
  it("sans MSE : natif s'il existe, sinon repli", () => {
    expect(chooseEngine({ hlsUrl: "x.m3u8", nativeHls: true, safari: false, hlsJsSupported: false })).toBe("native");
    expect(chooseEngine({ hlsUrl: "x.m3u8", nativeHls: false, safari: false, hlsJsSupported: false })).toBe("direct");
  });
  it("reconnaît Safari mais pas Chrome / Chrome iOS", () => {
    expect(isSafariBrowser(SAFARI)).toBe(true);
    expect(isSafariBrowser(CHROME)).toBe(false);
    expect(isSafariBrowser(IOS_CHROME)).toBe(false);
  });
});

describe("source selon le mode", () => {
  const video = t({ mediaKind: "VIDEO", hlsUrl: "v.m3u8", audioHlsUrl: "a.m3u8", videoUrl: "v.mp4", streamUrl: "a.m4a" });
  it("vidéo : master vidéo ; audio seul : audioHlsUrl", () => {
    expect(hlsUrlFor(video, "video")).toBe("v.m3u8");
    expect(hlsUrlFor(video, "audio")).toBe("a.m3u8");
  });
  it("audio seul sans audioHlsUrl : pas de HLS, repli sur streamUrl", () => {
    const v = { ...video, audioHlsUrl: null };
    expect(hlsUrlFor(v, "audio")).toBeNull();
    expect(directUrlFor(v, "audio")).toBe("a.m4a");
  });
  it("audio : hlsUrl ; repli streamUrl ; hlsUrl absent (API ancienne) : null", () => {
    expect(hlsUrlFor(t({ mediaKind: "AUDIO", hlsUrl: "a.m3u8" }), "audio")).toBe("a.m3u8");
    expect(hlsUrlFor(t({ mediaKind: "AUDIO", streamUrl: "a.m4a" }), "audio")).toBeNull();
    expect(directUrlFor(t({ mediaKind: "AUDIO", streamUrl: "a.m4a" }), "audio")).toBe("a.m4a");
  });
});

describe("Économie de data", () => {
  const audio = [{ bitrate: 48_000 }, { bitrate: 64_000 }];
  const video = [
    { height: 240, bitrate: 300_000 },
    { height: 360, bitrate: 500_000 },
    { height: 480, bitrate: 900_000 },
    { height: 720, bitrate: 1_600_000 },
  ];
  it("Économie : audio au niveau light, vidéo plafonnée à 360p", () => {
    expect(levelPolicy("saver", audio)).toEqual({ cap: 0, start: 0 });
    expect(levelPolicy("saver", video)).toEqual({ cap: 1, start: 0 });
  });
  it("Économie sans 360p : plafond sur 240p ; sans rien d'assez léger : le plus léger", () => {
    expect(levelPolicy("saver", [video[0], video[2]]).cap).toBe(0);
    expect(levelPolicy("saver", [video[2], video[3]]).cap).toBe(0);
  });
  it("Qualité max : pas de plafond, départ au plus haut ; Auto : rien d'imposé", () => {
    expect(levelPolicy("max", video)).toEqual({ cap: -1, start: 3 });
    expect(levelPolicy("auto", video)).toEqual({ cap: -1, start: -1 });
  });
  it("Auto respecte saveData et effectiveType", () => {
    expect(effectiveMode("auto", { saveData: true })).toBe("saver");
    expect(effectiveMode("auto", { effectiveType: "2g" })).toBe("saver");
    expect(effectiveMode("auto", { effectiveType: "slow-2g" })).toBe("saver");
    expect(effectiveMode("auto", { effectiveType: "3g" })).toBe("slow");
    expect(effectiveMode("auto", { effectiveType: "4g" })).toBe("auto");
    expect(effectiveMode("auto", {})).toBe("auto");
    // Un choix explicite prime sur le navigateur
    expect(effectiveMode("max", { saveData: true })).toBe("max");
    expect(effectiveMode("saver", { effectiveType: "4g" })).toBe("saver");
  });
  it("3g en Auto : vidéo ≤ 360p, audio libre", () => {
    expect(levelPolicy("slow", video)).toEqual({ cap: 1, start: 0 });
    expect(levelPolicy("slow", audio)).toEqual({ cap: -1, start: -1 });
  });
});
