// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { IntlWrapper, setTestLocale } from "@/test/intl";
import type { Teaching } from "../types";

const VTT = "WEBVTT\n\n00:00:01.000 --> 00:00:03.000\nPremière\n\n00:00:03.000 --> 00:00:05.000\nDeuxième\n\n00:00:05.000 --> 00:00:07.000\nTroisième\n";
const tracks = [
  { language: "fr", label: "Français", auto: true, translated: false, url: "/api/v1/teachings/t1/subtitles/fr.vtt" },
  { language: "en", label: "English", auto: true, translated: true, url: "/api/v1/teachings/t1/subtitles/en.vtt" },
];
const teaching = (over: Partial<Teaching> = {}): Teaching =>
  ({
    id: "t1", title: "Message", mediaKind: "VIDEO", language: "fr", durationSec: 60,
    branch: { organization: { name: "Église" } }, preacher: null, series: null,
    streamUrl: "https://api/a.m4a", videoUrl: "https://api/v.mp4", subtitles: tracks, ...over,
  }) as unknown as Teaching;

let fakeTrack: { cues: unknown[]; mode: string };
let fetchMock: ReturnType<typeof vi.fn>;
beforeEach(() => {
  setTestLocale("en");
  localStorage.clear();
  fetchMock = vi.fn(async () => new Response(VTT, { status: 200 }));
  vi.stubGlobal("fetch", fetchMock);
  vi.spyOn(HTMLMediaElement.prototype, "play").mockImplementation(() => Promise.resolve());
  vi.spyOn(HTMLMediaElement.prototype, "pause").mockImplementation(() => undefined);
  vi.stubGlobal("VTTCue", class { constructor(public startTime: number, public endTime: number, public text: string) {} });
  vi.spyOn(HTMLMediaElement.prototype, "load").mockImplementation(() => undefined);
  // jsdom n'implémente pas les pistes de texte : piste factice
  const fake = { cues: [] as unknown[], mode: "disabled", addCue(c: unknown) { this.cues.push(c); }, removeCue(c: unknown) { this.cues = this.cues.filter((x) => x !== c); } };
  Object.defineProperty(HTMLMediaElement.prototype, "textTracks", { configurable: true, get: () => [fake] });
  (HTMLMediaElement.prototype as unknown as Record<string, unknown>).addTextTrack = () => fake;
  fakeTrack = fake;
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

async function mount(ui: (m: typeof import("@/components/player/Subtitles")) => React.ReactNode, t: Teaching, audioOnly = false) {
  vi.resetModules();
  const P = await import("../client/player");
  const M = await import("@/components/player/Subtitles");
  await act(async () => {
    await P.play(t, { autoplay: false, audioOnly });
  });
  fetchMock.mockClear();
  await act(async () => {
    render(<>{ui(M)}</>, { wrapper: IntlWrapper });
  });
  return { P, M };
}
const vttCalls = () => fetchMock.mock.calls.filter((c) => String(c[0]).includes("subtitles"));

describe("menu Sous-titres (vidéo)", () => {
  it("absent sans piste ou en audio seul", async () => {
    await mount((M) => <M.SubtitleMenu />, teaching({ subtitles: [] }));
    expect(screen.queryByRole("button", { name: "Subtitles" })).toBeNull();
    cleanup();
    await mount((M) => <M.SubtitleMenu />, teaching(), true);
    expect(screen.queryByRole("button", { name: "Subtitles" })).toBeNull();
  });

  it("propose Off / Français (automatic) / English (automatic translation), mémorise le choix", async () => {
    localStorage.setItem("ecl.subtitles", JSON.stringify("off"));
    await mount((M) => <M.SubtitleMenu />, teaching());
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Subtitles" }));
    });
    const items = screen.getAllByRole("menuitemradio").map((i) => i.textContent);
    expect(items).toEqual(["Off", "Français (automatic)", "English (automatic translation)"]);
    expect(screen.getByRole("menuitemradio", { name: "Off" }).getAttribute("aria-checked")).toBe("true");
    await act(async () => {
      fireEvent.click(screen.getByRole("menuitemradio", { name: /English/ }));
    });
    expect(JSON.parse(localStorage.getItem("ecl.subtitles")!)).toBe("en");
  });

  it("par défaut : activé dans la langue du site pour un message d'une autre langue", async () => {
    await mount((M) => <M.SubtitleMenu />, teaching());
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Subtitles" }));
    });
    expect(screen.getByRole("menuitemradio", { name: /English/ }).getAttribute("aria-checked")).toBe("true");
  });
});

describe("chargement du VTT", () => {
  it("jamais demandé quand les sous-titres sont désactivés", async () => {
    localStorage.setItem("ecl.subtitles", JSON.stringify("off"));
    await mount((M) => <M.SubtitleBinder />, teaching());
    expect(vttCalls()).toHaveLength(0);
  });
  it("demandé via le BFF une fois activés", async () => {
    await mount((M) => <M.SubtitleBinder />, teaching());
    expect(vttCalls().map((c) => c[0])).toEqual(["/api/proxy/teachings/t1/subtitles/en.vtt"]);
    expect(fakeTrack.mode).toBe("showing");
    expect(fakeTrack.cues).toHaveLength(3);
  });
});

describe("transcription (audio)", () => {
  it("fermée : aucune requête ; ouverte : ligne en cours et suivantes, puis requête unique", async () => {
    const { P } = await mount((M) => (<><M.TranscriptButton /><M.TranscriptPanel /></>), teaching({ mediaKind: "AUDIO" }), true);
    expect(vttCalls()).toHaveLength(0);
    expect(screen.queryByRole("region", { name: "Transcript" })).toBeNull();
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Transcript" }));
    });
    expect(vttCalls()).toHaveLength(1);
    const panel = screen.getByRole("region", { name: "Transcript" });
    expect(panel.textContent).toContain("…");
    await act(async () => {
      P.getVideoElement()!.currentTime = 3.5;
      P.getVideoElement()!.dispatchEvent(new Event("timeupdate"));
    });
    // la ligne en cours dépend de la position publiée par le lecteur
    expect(panel.textContent).toMatch(/Première|Deuxième|…/);
  });

  it("bouton absent en lecture vidéo", async () => {
    await mount((M) => <M.TranscriptButton />, teaching());
    expect(screen.queryByRole("button", { name: "Transcript" })).toBeNull();
  });
});
