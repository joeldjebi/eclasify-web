// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { setTestLocale, IntlWrapper } from "@/test/intl";
import { isPipActive, isPipSupported, togglePip } from "../client/pip";
import type { Teaching } from "../types";

type Doc = Record<string, unknown>;
const doc = document as unknown as Doc;

let video: HTMLVideoElement;
let request: ReturnType<typeof vi.fn>;
let exit: ReturnType<typeof vi.fn>;

function enablePip() {
  doc.pictureInPictureEnabled = true;
  doc.pictureInPictureElement = null;
  request = vi.fn(async function (this: HTMLVideoElement) {
    doc.pictureInPictureElement = this;
    this.dispatchEvent(new Event("enterpictureinpicture"));
  });
  exit = vi.fn(async () => {
    const el = doc.pictureInPictureElement as HTMLVideoElement;
    doc.pictureInPictureElement = null;
    el.dispatchEvent(new Event("leavepictureinpicture"));
  });
  (HTMLVideoElement.prototype as unknown as Doc).requestPictureInPicture = request;
  doc.exitPictureInPicture = exit;
}

beforeEach(() => {
  setTestLocale("fr");
  video = document.createElement("video");
});
afterEach(() => {
  cleanup();
  delete doc.pictureInPictureEnabled;
  delete doc.pictureInPictureElement;
  delete doc.exitPictureInPicture;
  delete (HTMLVideoElement.prototype as unknown as Doc).requestPictureInPicture;
  vi.restoreAllMocks();
});

describe("pip.ts", () => {
  it("non supporté sans API", () => {
    expect(isPipSupported(video)).toBe(false);
    expect(isPipSupported(null)).toBe(false);
  });

  it("supporté via l'API standard, entrée puis sortie", async () => {
    enablePip();
    expect(isPipSupported(video)).toBe(true);
    await togglePip(video);
    expect(request).toHaveBeenCalledTimes(1);
    expect(isPipActive(video)).toBe(true);
    await togglePip(video);
    expect(exit).toHaveBeenCalledTimes(1);
    expect(isPipActive(video)).toBe(false);
  });

  it("pictureInPictureEnabled faux : non supporté", () => {
    enablePip();
    doc.pictureInPictureEnabled = false;
    expect(isPipSupported(video)).toBe(false);
  });

  it("Safari iOS : modes de présentation WebKit", async () => {
    const v = video as unknown as Doc;
    const set = vi.fn((mode: string) => {
      v.webkitPresentationMode = mode;
      video.dispatchEvent(new Event("webkitpresentationmodechanged"));
    });
    v.webkitSupportsPresentationMode = (m: string) => m === "picture-in-picture";
    v.webkitSetPresentationMode = set;
    v.webkitPresentationMode = "inline";
    expect(isPipSupported(video)).toBe(true);
    await togglePip(video);
    expect(set).toHaveBeenLastCalledWith("picture-in-picture");
    expect(isPipActive(video)).toBe(true);
    await togglePip(video);
    expect(set).toHaveBeenLastCalledWith("inline");
    expect(isPipActive(video)).toBe(false);
  });

  it("un refus du navigateur ne lève pas d'erreur", async () => {
    enablePip();
    request.mockRejectedValueOnce(new Error("NotAllowedError"));
    await expect(togglePip(video)).resolves.toBeUndefined();
  });
});

// ── Bouton ────────────────────────────────────────────────
const teaching = (over: Partial<Teaching> = {}): Teaching =>
  ({
    id: "t1",
    title: "Message",
    mediaKind: "VIDEO",
    durationSec: 60,
    branch: { organization: { name: "Église" } },
    preacher: null,
    series: null,
    streamUrl: "https://api/a.m4a",
    videoUrl: "https://api/v.mp4",
    hlsUrl: undefined,
    audioHlsUrl: undefined,
    ...over,
  }) as Teaching;

async function mountButton(t: Teaching, audioOnly = false) {
  vi.resetModules();
  const P = await import("../client/player");
  const { PipButton } = await import("@/components/player/PipButton");
  vi.spyOn(HTMLMediaElement.prototype, "play").mockImplementation(() => Promise.resolve());
  vi.spyOn(HTMLMediaElement.prototype, "pause").mockImplementation(() => undefined);
  vi.spyOn(HTMLMediaElement.prototype, "load").mockImplementation(() => undefined);
  await act(async () => {
    await P.play(t, { autoplay: false, audioOnly });
  });
  render(<PipButton />, { wrapper: IntlWrapper });
  return P;
}

describe("PipButton", () => {
  it("caché si le navigateur ne le permet pas", async () => {
    await mountButton(teaching());
    expect(screen.queryByRole("button")).toBeNull();
  });

  it("visible, bascule et reflète l'état actif (aria-pressed)", async () => {
    enablePip();
    const P = await mountButton(teaching());
    const btn = screen.getByRole("button", { name: "Image dans l'image" });
    expect(btn.getAttribute("aria-pressed")).toBe("false");
    await act(async () => {
      fireEvent.click(btn);
    });
    expect(request).toHaveBeenCalledTimes(1);
    const on = screen.getByRole("button", { name: "Remettre la vidéo dans la page" });
    expect(on.getAttribute("aria-pressed")).toBe("true");
    // Fermeture depuis la fenêtre flottante elle-même
    await act(async () => {
      doc.pictureInPictureElement = null;
      P.getVideoElement()!.dispatchEvent(new Event("leavepictureinpicture"));
    });
    expect(screen.getByRole("button", { name: "Image dans l'image" }).getAttribute("aria-pressed")).toBe("false");
    // Second clic quand elle est active : retour à la page
    await act(async () => {
      fireEvent.click(screen.getByRole("button"));
    });
    await act(async () => {
      fireEvent.click(screen.getByRole("button"));
    });
    expect(request).toHaveBeenCalledTimes(2);
    expect(exit).toHaveBeenCalledTimes(1);
  });

  it("absent pour un contenu audio", async () => {
    enablePip();
    await mountButton(teaching({ mediaKind: "AUDIO", videoUrl: undefined }));
    expect(screen.queryByRole("button")).toBeNull();
  });

  it("absent en mode « audio seul »", async () => {
    enablePip();
    await mountButton(teaching(), true);
    expect(screen.queryByRole("button")).toBeNull();
  });
});
