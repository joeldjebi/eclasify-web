// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { IntlWrapper, setTestLocale } from "@/test/intl";
import type { Teaching } from "../types";

class FakeHls {
  static instances: FakeHls[] = [];
  static isSupported = () => true;
  static Events = { MANIFEST_PARSED: "mp", LEVEL_SWITCHED: "ls", FRAG_BUFFERED: "fb", ERROR: "err" };
  static ErrorTypes = { NETWORK_ERROR: "n", MEDIA_ERROR: "m" };
  levels: unknown[] = [];
  url = "";
  config: Record<string, unknown>;
  constructor(config: Record<string, unknown>) {
    this.config = config;
    FakeHls.instances.push(this);
  }
  on() {}
  attachMedia() {}
  loadSource(u: string) {
    this.url = u;
  }
  destroy() {}
}
vi.mock("../client/hls-loader", () => ({ loadHls: () => Promise.resolve(FakeHls) }));

const times = new WeakMap<HTMLMediaElement, number>();
const paused = new WeakMap<HTMLMediaElement, boolean>();
const track = (language: string, original: boolean) => ({
  language, label: language === "fr" ? "Français" : "English", original, dubbed: !original,
  hlsUrl: `https://h/${language}/video.m3u8`, audioHlsUrl: `https://h/${language}/audio.m3u8`,
});
const teaching = (over: Partial<Teaching> = {}): Teaching =>
  ({
    id: "t1", title: "Message", mediaKind: "VIDEO", language: "fr", durationSec: 3600,
    branch: { organization: { name: "Église" } }, preacher: null, series: null,
    streamUrl: "https://api/a.m4a", videoUrl: "https://api/v.mp4",
    hlsUrl: "https://h/fr/video.m3u8", audioHlsUrl: "https://h/fr/audio.m3u8",
    audioTracks: [track("fr", true), track("en", false)], ...over,
  }) as unknown as Teaching;

beforeEach(() => {
  setTestLocale("fr");
  localStorage.clear();
  FakeHls.instances = [];
  const proto = HTMLMediaElement.prototype;
  Object.defineProperty(proto, "currentTime", { configurable: true, get() { return times.get(this) ?? 0; }, set(v: number) { times.set(this, v); } });
  Object.defineProperty(proto, "paused", { configurable: true, get() { return paused.get(this) ?? true; } });
  vi.spyOn(proto, "play").mockImplementation(function (this: HTMLMediaElement) { paused.set(this, false); return Promise.resolve(); });
  vi.spyOn(proto, "pause").mockImplementation(function (this: HTMLMediaElement) { paused.set(this, true); });
  vi.spyOn(proto, "load").mockImplementation(() => undefined);
  vi.spyOn(proto, "canPlayType").mockImplementation(() => "");
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

async function start(t: Teaching, opts: { audioOnly?: boolean; autoplay?: boolean } = {}) {
  vi.resetModules();
  const P = await import("../client/player");
  const M = await import("@/components/player/AudioLang");
  await act(async () => {
    await P.play(t, { autoplay: false, ...opts });
  });
  return { P, M };
}
const urls = () => FakeHls.instances.map((h) => h.url);

describe("lecteur : langue audio", () => {
  it("langue du site sans doublage : original ; avec doublage dans la langue du site : piste doublée", async () => {
    let { P } = await start(teaching());
    expect(P.getPlayerState().audioLang).toBe("fr");
    expect(urls()).toEqual(["https://h/fr/video.m3u8"]);
    cleanup();
    setTestLocale("en");
    FakeHls.instances = [];
    ({ P } = await start(teaching()));
    expect(P.getPlayerState().audioLang).toBe("en");
    expect(urls()).toEqual(["https://h/en/video.m3u8"]);
  });

  it("le choix mémorisé l'emporte ; audio seul : audioHlsUrl de la langue", async () => {
    localStorage.setItem("ecl.audioLang", JSON.stringify("en"));
    const { P } = await start(teaching(), { audioOnly: true });
    expect(urls()).toEqual(["https://h/en/audio.m3u8"]);
    expect(P.getPlayerState().audioLang).toBe("en");
  });

  it("changement : même position, même état, même vitesse ; choix mémorisé ; sans nouvelle écoute", async () => {
    const { P } = await start(teaching(), { autoplay: true });
    P.setRate(1.5);
    const el = P.getVideoElement()!;
    el.currentTime = 754;
    await act(async () => {
      await P.setAudioLang("en");
    });
    expect(FakeHls.instances[1].url).toBe("https://h/en/video.m3u8");
    expect(FakeHls.instances[1].config.startPosition).toBe(754);
    expect(P.getTimeState().position).toBe(754);
    expect(el.paused).toBe(false);
    expect(el.playbackRate).toBe(1.5);
    expect(P.getPlayerState().audioLang).toBe("en");
    expect(JSON.parse(localStorage.getItem("ecl.audioLang")!)).toBe("en");
    expect(P.getPlayerState().current?.id).toBe("t1");

    // en pause : reste en pause
    await act(async () => {
      P.pause();
      await P.setAudioLang("fr");
    });
    expect(FakeHls.instances[2].url).toBe("https://h/fr/video.m3u8");
    expect(el.paused).toBe(true);
  });

  it("passage en audio seul après un changement de langue : reste dans la langue", async () => {
    const { P } = await start(teaching());
    await act(async () => {
      await P.setAudioLang("en");
      await P.setAudioOnly(true);
    });
    expect(urls().at(-1)).toBe("https://h/en/audio.m3u8");
  });

  it("une langue sans piste est mémorisée mais ne recharge rien", async () => {
    const { P } = await start(teaching({ audioTracks: undefined }));
    await act(async () => {
      await P.setAudioLang("en");
    });
    expect(FakeHls.instances).toHaveLength(1);
    expect(P.getPlayerState().audioLang).toBe("fr");
  });
});

describe("menu « Langue audio »", () => {
  it("absent avec une seule piste", async () => {
    const { M } = await start(teaching({ audioTracks: undefined }));
    render(<M.AudioLangMenu />, { wrapper: IntlWrapper });
    expect(screen.queryByRole("button", { name: "Langue audio" })).toBeNull();
  });

  it("libellés fr puis en, choix appliqué", async () => {
    const { P, M } = await start(teaching());
    render(<M.AudioLangMenu />, { wrapper: IntlWrapper });
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Langue audio" }));
    });
    expect(screen.getAllByRole("menuitemradio").map((i) => i.textContent)).toEqual(["Français (original)", "English (doublé)"]);
    expect(screen.getByRole("menuitemradio", { name: /Français/ }).getAttribute("aria-checked")).toBe("true");
    await act(async () => {
      fireEvent.click(screen.getByRole("menuitemradio", { name: /English/ }));
    });
    expect(P.getPlayerState().audioLang).toBe("en");
    cleanup();
    setTestLocale("en");
    render(<M.AudioLangMenu />, { wrapper: IntlWrapper });
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Audio language" }));
    });
    expect(screen.getAllByRole("menuitemradio").map((i) => i.textContent)).toEqual(["Français (original)", "English (dubbed)"]);
  });
});
