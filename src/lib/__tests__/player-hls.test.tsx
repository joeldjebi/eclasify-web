// @vitest-environment jsdom
import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { DataSaverMenu } from "@/components/player/Menus";
import { setTestLocale } from "@/test/intl";
import type { Teaching } from "../types";

// ── Faux hls.js (aucun réseau) ────────────────────────────
type Handler = (event: string, data?: unknown) => void;
class FakeHls {
  static instances: FakeHls[] = [];
  static supported = true;
  static isSupported = () => FakeHls.supported;
  static Events = { MANIFEST_PARSED: "mp", LEVEL_SWITCHED: "ls", FRAG_BUFFERED: "fb", ERROR: "err" };
  static ErrorTypes = { NETWORK_ERROR: "networkError", MEDIA_ERROR: "mediaError" };
  handlers = new Map<string, Handler[]>();
  levels: { height: number; width: number; bitrate: number }[] = [];
  autoLevelCapping = -1;
  startLevel = -1;
  currentLevel = -1;
  nextLevel = -1;
  destroyed = false;
  url = "";
  config: Record<string, unknown>;
  media: HTMLMediaElement | null = null;
  constructor(config: Record<string, unknown>) {
    this.config = config;
    FakeHls.instances.push(this);
  }
  on(ev: string, h: Handler) {
    this.handlers.set(ev, [...(this.handlers.get(ev) ?? []), h]);
  }
  emit(ev: string, data?: unknown) {
    this.handlers.get(ev)?.forEach((h) => h(ev, data));
  }
  attachMedia(el: HTMLMediaElement) {
    this.media = el;
  }
  loadSource(u: string) {
    this.url = u;
  }
  destroy() {
    this.destroyed = true;
  }
  startLoad() {}
  recoverMediaError() {}
}
vi.mock("../client/hls-loader", () => ({ loadHls: () => Promise.resolve(FakeHls) }));

// ── Éléments média simulés (jsdom n'en implémente pas la lecture) ──
const times = new WeakMap<HTMLMediaElement, number>();
const pausedFlags = new WeakMap<HTMLMediaElement, boolean>();
let canHls = "";
beforeEach(() => {
  const proto = HTMLMediaElement.prototype;
  Object.defineProperty(proto, "currentTime", { configurable: true, get() { return times.get(this) ?? 0; }, set(v: number) { times.set(this, v); } });
  Object.defineProperty(proto, "paused", { configurable: true, get() { return pausedFlags.get(this) ?? true; } });
  vi.spyOn(proto, "play").mockImplementation(function (this: HTMLMediaElement) {
    pausedFlags.set(this, false);
    return Promise.resolve();
  });
  vi.spyOn(proto, "pause").mockImplementation(function (this: HTMLMediaElement) {
    pausedFlags.set(this, true);
  });
  vi.spyOn(proto, "load").mockImplementation(() => undefined);
  vi.spyOn(proto, "canPlayType").mockImplementation(() => canHls as CanPlayTypeResult);
  FakeHls.instances = [];
  FakeHls.supported = true;
  canHls = "";
  localStorage.clear();
});
afterEach(() => vi.restoreAllMocks());

const teaching = (over: Partial<Teaching> = {}): Teaching =>
  ({
    id: "t1",
    title: "Message",
    mediaKind: "VIDEO",
    durationSec: 3600,
    branch: { organization: { name: "Église" } },
    preacher: null,
    series: null,
    streamUrl: "https://api/a.m4a",
    videoUrl: "https://api/v.mp4",
    hlsUrl: "https://api/hls/tok/video/master.m3u8",
    audioHlsUrl: "https://api/hls/tok/audio/master.m3u8",
    ...over,
  }) as Teaching;

async function fresh() {
  vi.resetModules();
  return import("../client/player");
}
const level = (height: number, bitrate: number) => ({ height, width: height * 1.78, bitrate });

describe("lecteur : source HLS", () => {
  it("hls.js sur un navigateur sans HLS natif ; la position de reprise est passée à hls.js", async () => {
    const P = await fresh();
    await P.play(teaching(), { startAt: 120, autoplay: false });
    expect(P.getPlayerState().engine).toBe("hlsjs");
    const hls = FakeHls.instances[0];
    expect(hls.url).toBe("https://api/hls/tok/video/master.m3u8");
    expect(hls.config.startPosition).toBe(120);
    expect(P.getVideoElement()?.getAttribute("src")).toBeNull();
  });

  it("Safari (natif) : src = master.m3u8, hls.js jamais instancié", async () => {
    canHls = "maybe";
    vi.spyOn(navigator, "userAgent", "get").mockReturnValue("Mozilla/5.0 (Macintosh) AppleWebKit/605.1.15 Version/18.0 Safari/605.1.15");
    const P = await fresh();
    await P.play(teaching(), { startAt: 30, autoplay: false });
    expect(P.getPlayerState().engine).toBe("native");
    expect(FakeHls.instances).toHaveLength(0);
    const v = P.getVideoElement()!;
    expect(v.getAttribute("src")).toBe("https://api/hls/tok/video/master.m3u8");
    expect(v.currentTime).toBe(30);
  });

  it("hlsUrl null : fichier direct, hls.js jamais instancié", async () => {
    const P = await fresh();
    await P.play(teaching({ hlsUrl: null, audioHlsUrl: null }), { autoplay: false });
    expect(P.getPlayerState().engine).toBe("direct");
    expect(FakeHls.instances).toHaveLength(0);
    expect(P.getVideoElement()?.getAttribute("src")).toBe("https://api/v.mp4");
    expect(P.getPlayerState().error).toBeNull();
  });

  it("hls.js indisponible (sans MSE) : fichier direct", async () => {
    FakeHls.supported = false;
    const P = await fresh();
    await P.play(teaching(), { autoplay: false });
    expect(P.getPlayerState().engine).toBe("direct");
  });

  it("erreur fatale au démarrage (master 404) : repli silencieux sur le fichier, même position, sans message", async () => {
    const P = await fresh();
    await P.play(teaching(), { startAt: 95, autoplay: true });
    const hls = FakeHls.instances[0];
    const v = P.getVideoElement()!;
    v.currentTime = 95;
    act(() => hls.emit("err", { fatal: true, type: "networkError", response: { code: 404 } }));
    expect(hls.destroyed).toBe(true);
    expect(P.getPlayerState().engine).toBe("direct");
    expect(v.getAttribute("src")).toBe("https://api/v.mp4");
    expect(v.currentTime).toBe(95);
    expect(P.getPlayerState().error).toBeNull();
    expect(v.play).toHaveBeenCalled();
  });

  it("une erreur non fatale ne change rien", async () => {
    const P = await fresh();
    await P.play(teaching(), { autoplay: false });
    FakeHls.instances[0].emit("err", { fatal: false, type: "networkError" });
    expect(P.getPlayerState().engine).toBe("hlsjs");
  });
});

describe("lecteur : Économie de data", () => {
  const manifest = (hls: FakeHls, levels: ReturnType<typeof level>[]) => {
    hls.levels = levels;
    hls.emit("mp");
  };
  const VIDEO = [level(240, 300_000), level(360, 500_000), level(480, 900_000), level(720, 1_600_000)];

  it("Économie : vidéo plafonnée à 360p, départ au niveau le plus léger ; mémorisé", async () => {
    const P = await fresh();
    P.init();
    P.setDataMode("saver");
    expect(localStorage.getItem("ecl.dataMode")).toBe('"saver"');
    await P.play(teaching(), { autoplay: false });
    const hls = FakeHls.instances[0];
    manifest(hls, VIDEO);
    expect(hls.autoLevelCapping).toBe(1);
    expect(hls.startLevel).toBe(0);
    expect(hls.config.maxBufferLength).toBe(15);
  });

  it("Économie : audio au niveau light (indice 0)", async () => {
    const P = await fresh();
    P.init();
    P.setDataMode("saver");
    await P.play(teaching({ mediaKind: "AUDIO", hlsUrl: "https://api/hls/tok/audio/master.m3u8" }), { autoplay: false });
    const hls = FakeHls.instances[0];
    manifest(hls, [{ height: 0, width: 0, bitrate: 48_000 }, { height: 0, width: 0, bitrate: 64_000 }]);
    expect(hls.autoLevelCapping).toBe(0);
  });

  it("changer de réglage en cours de lecture abaisse le plafond tout de suite", async () => {
    const P = await fresh();
    P.init();
    await P.play(teaching(), { autoplay: false });
    const hls = FakeHls.instances[0];
    manifest(hls, VIDEO);
    expect(hls.autoLevelCapping).toBe(-1);
    hls.currentLevel = 3;
    P.setDataMode("saver");
    expect(hls.autoLevelCapping).toBe(1);
    expect(hls.nextLevel).toBe(1);
    P.setDataMode("max");
    expect(hls.autoLevelCapping).toBe(-1);
    expect(hls.startLevel).toBe(3);
    expect(hls.nextLevel).toBe(3);
  });

  it("Auto respecte navigator.connection.saveData", async () => {
    Object.defineProperty(navigator, "connection", { configurable: true, value: { saveData: true, effectiveType: "4g", addEventListener() {} } });
    try {
      const P = await fresh();
      P.init();
      await P.play(teaching(), { autoplay: false });
      const hls = FakeHls.instances[0];
      manifest(hls, VIDEO);
      expect(hls.autoLevelCapping).toBe(1);
    } finally {
      Reflect.deleteProperty(navigator, "connection");
    }
  });

  it("le réglage mémorisé est relu au démarrage", async () => {
    localStorage.setItem("ecl.dataMode", '"max"');
    const P = await fresh();
    P.init();
    expect(P.getPlayerState().dataMode).toBe("max");
  });
});

describe("lecteur : vidéo en audio seul", () => {
  it("bascule sur audioHlsUrl à la même seconde, libère la vidéo, et revient", async () => {
    const P = await fresh();
    await P.play(teaching(), { startAt: 100, autoplay: true });
    const video = P.getVideoElement()!;
    video.currentTime = 754;
    expect(P.getPlayerState().mode).toBe("video");
    await act(async () => {
      await P.setAudioOnly(true);
    });
    expect(P.getPlayerState().mode).toBe("audio");
    const [videoHls, audioHls] = FakeHls.instances;
    expect(videoHls.destroyed).toBe(true);
    expect(audioHls.url).toBe("https://api/hls/tok/audio/master.m3u8");
    expect(audioHls.config.startPosition).toBe(754);
    expect(P.getTimeState().position).toBe(754);

    await act(async () => {
      await P.setAudioOnly(false);
    });
    expect(FakeHls.instances[2].url).toBe("https://api/hls/tok/video/master.m3u8");
  });

  it("sans audioHlsUrl : repli sur streamUrl, position conservée", async () => {
    const P = await fresh();
    await P.play(teaching({ audioHlsUrl: null }), { autoplay: false });
    P.getVideoElement()!.currentTime = 321;
    await act(async () => {
      await P.setAudioOnly(true);
    });
    expect(P.getPlayerState().engine).toBe("direct");
    expect(P.getTimeState().position).toBe(321);
  });
});

describe("menu Économie de data (textes)", () => {
  it("en français puis en anglais", async () => {
    setTestLocale("fr");
    const { unmount } = render(<DataSaverMenu />);
    fireEvent.click(screen.getByRole("button", { name: "Économie de data" }));
    expect(screen.getByRole("menuitemradio", { name: /Auto/ })).toBeTruthy();
    expect(screen.getByRole("menuitemradio", { name: /Économie/ })).toBeTruthy();
    expect(screen.getByRole("menuitemradio", { name: /Qualité max/ })).toBeTruthy();
    unmount();
    setTestLocale("en");
    render(<DataSaverMenu />);
    fireEvent.click(screen.getByRole("button", { name: "Data saver" }));
    expect(screen.getByRole("menuitemradio", { name: /Saver/ })).toBeTruthy();
    expect(screen.getByRole("menuitemradio", { name: /Max quality/ })).toBeTruthy();
  });
});
