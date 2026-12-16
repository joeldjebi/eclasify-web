// @vitest-environment jsdom
/**
 * Témoignages V2 : carte de fin d'écoute (80 %), droit de témoigner, formulaires note vocale et
 * vidéo (enregistrement MediaRecorder simulé), consentement, pas d'anonymat, affichage public.
 * L'API est simulée : aucun appel réseau.
 */
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { TestimonyPublic } from "@/lib/impact";
import type { Teaching } from "@/lib/types";
import { ImpactSheet } from "./impact/ImpactSheet";
import { TestimonyCard } from "./impact/Testimonies";
import { __resetPrompt, TestimonyPromptCard, TestimonyPromptWatcher } from "./impact/TestimonyPrompt";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }), usePathname: () => "/t/t1" }));
vi.mock("next/link", () => ({
  default: ({ href, children, ...rest }: { href: string; children: React.ReactNode; prefetch?: boolean }) => (
    <a href={href} {...{ ...rest, prefetch: undefined }}>
      {children}
    </a>
  ),
}));

const session = { status: "authenticated" as "authenticated" | "guest", me: { id: "u1" } };
const player = { current: null as Partial<Teaching> | null };
vi.mock("@/lib/client/hooks", async (orig) => ({
  ...(await orig<typeof import("@/lib/client/hooks")>()),
  useSession: () => session,
  usePlayer: () => ({ current: player.current }),
  usePlayerTime: () => ({ position: 0, duration: 600, buffered: 0 }),
}));

const heard = { sec: 0 };
const flush = vi.fn(async () => undefined);
vi.mock("@/lib/client/player", async (orig) => ({
  ...(await orig<typeof import("@/lib/client/player")>()),
  getHeardSecFor: () => heard.sec,
  flushProgressNow: () => flush(),
}));

const api = vi.fn();
vi.mock("@/lib/client/session", async (orig) => ({
  ...(await orig<typeof import("@/lib/client/session")>()),
  api: (...args: unknown[]) => api(...args),
}));
vi.mock("@/lib/client/toast", async (orig) => ({ ...(await orig<typeof import("@/lib/client/toast")>()), toast: vi.fn() }));

const ELIGIBLE = { eligible: true, listenedPercent: 90, requiredPercent: 80, reason: "ELIGIBLE", hasTestimony: false, canClaimAttendance: false };
const LOCKED = { eligible: false, listenedPercent: 50, requiredPercent: 80, reason: "NOT_ENOUGH_LISTENED", hasTestimony: false, canClaimAttendance: true };

/** Enregistreur simulé : produit un Blob à l'arrêt, comme MediaRecorder. */
class FakeRecorder {
  static instances: FakeRecorder[] = [];
  static isTypeSupported = () => true;
  state: "inactive" | "recording" = "inactive";
  mimeType: string;
  ondataavailable: ((e: { data: Blob }) => void) | null = null;
  onstop: (() => void) | null = null;
  onerror: (() => void) | null = null;
  constructor(
    public stream: unknown,
    opts?: { mimeType?: string },
  ) {
    this.mimeType = opts?.mimeType ?? "audio/webm";
    FakeRecorder.instances.push(this);
  }
  start() {
    this.state = "recording";
  }
  stop() {
    if (this.state === "inactive") return;
    this.state = "inactive";
    this.ondataavailable?.({ data: new Blob(["xxxx"], { type: this.mimeType }) });
    this.onstop?.();
  }
}

const stopTrack = vi.fn();
const getUserMedia = vi.fn(async () => ({ getTracks: () => [{ stop: stopTrack }] }));

beforeEach(() => {
  session.status = "authenticated";
  player.current = null;
  heard.sec = 0;
  api.mockReset();
  flush.mockClear();
  localStorage.clear();
  __resetPrompt();
  FakeRecorder.instances = [];
  vi.stubGlobal("MediaRecorder", FakeRecorder);
  Object.defineProperty(navigator, "mediaDevices", { configurable: true, value: { getUserMedia } });
  URL.createObjectURL = vi.fn(() => "blob:local-preview");
  URL.revokeObjectURL = vi.fn();
  HTMLMediaElement.prototype.play = vi.fn(async () => undefined);
  HTMLMediaElement.prototype.pause = vi.fn();
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

const teaching = { id: "t1", title: "La paix au milieu de l'orage", mediaKind: "AUDIO", durationSec: 600 } as Partial<Teaching>;

const noop = () => undefined;

function mockApi(eligibility = ELIGIBLE) {
  api.mockImplementation(async (path: string, opts?: { method?: string }) => {
    if (path.endsWith("/testimony-eligibility")) return eligibility;
    if (path === "testimonies/charter") return { text: "Charte" };
    if (path === "testimonies/media" && opts?.method === "POST") return { id: "media-1", format: "VOICE", status: "PROCESSING", durationSec: 5 };
    if (path.endsWith("/impact") && opts?.method === "POST") return { helped: true, helpedCount: 1, testimony: { id: "x1", status: "PENDING" } };
    throw new Error(`appel inattendu : ${opts?.method ?? "GET"} ${path}`);
  });
}

const openSheet = async (format: "TEXT" | "VOICE" | "VIDEO" = "TEXT", target = { kind: "teaching", id: "t1" } as const) => {
  render(<ImpactSheet target={target} initialFormat={format} mine={null} onClose={noop} onSaved={noop} onRemoved={noop} />);
  await act(async () => undefined);
  return screen.getByRole("dialog");
};

const sentBody = () => {
  const call = api.mock.calls.find(([p, o]) => String(p).endsWith("/impact") && (o as { method?: string })?.method === "POST");
  return (call?.[1] as { body: Record<string, unknown> } | undefined)?.body;
};

describe("carte de fin d'écoute", () => {
  it("apparaît dès 80 % réellement écoutés, avec Écrire, Note vocale et Vidéo", async () => {
    mockApi();
    player.current = teaching;
    heard.sec = 480; // 80 % de 600 s
    render(
      <>
        <TestimonyPromptWatcher />
        <TestimonyPromptCard teachingId="t1" onChoose={noop} />
      </>,
    );
    await act(async () => undefined);
    const card = screen.getByTestId("testimony-prompt");
    expect(within(card).getByText(/Ce message vous a parlé/)).toBeTruthy();
    for (const f of ["Écrire", "Note vocale", "Vidéo"]) expect(within(card).getByRole("button", { name: f })).toBeTruthy();
    expect(flush).toHaveBeenCalled(); // la progression est envoyée avant la vérification
  });

  it("pas avant 80 % : 79 % écoutés ne déclenche rien", async () => {
    mockApi();
    player.current = teaching;
    heard.sec = 479;
    render(
      <>
        <TestimonyPromptWatcher />
        <TestimonyPromptCard teachingId="t1" onChoose={noop} />
      </>,
    );
    await act(async () => undefined);
    expect(screen.queryByTestId("testimony-prompt")).toBeNull();
    expect(api).not.toHaveBeenCalled();
  });

  it("une seule relance par message et par fidèle (mémorisée), même après rechargement", async () => {
    mockApi();
    player.current = teaching;
    heard.sec = 590;
    const first = render(
      <>
        <TestimonyPromptWatcher />
        <TestimonyPromptCard teachingId="t1" onChoose={noop} />
      </>,
    );
    await act(async () => undefined);
    expect(screen.getByTestId("testimony-prompt")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Plus tard" }));
    expect(screen.queryByTestId("testimony-prompt")).toBeNull();
    first.unmount();

    // « Rechargement » : l'état en mémoire est perdu, la mémoire locale reste
    __resetPrompt();
    api.mockClear();
    render(
      <>
        <TestimonyPromptWatcher />
        <TestimonyPromptCard teachingId="t1" onChoose={noop} />
      </>,
    );
    await act(async () => undefined);
    expect(screen.queryByTestId("testimony-prompt")).toBeNull();
    expect(api).not.toHaveBeenCalled();
  });

  it("pas de relance si l'API dit que le fidèle ne peut pas témoigner (ex. écoute pas encore connue)", async () => {
    mockApi({ ...LOCKED, listenedPercent: 40 });
    player.current = teaching;
    heard.sec = 500;
    render(
      <>
        <TestimonyPromptWatcher />
        <TestimonyPromptCard teachingId="t1" onChoose={noop} />
      </>,
    );
    await act(async () => undefined);
    expect(screen.queryByTestId("testimony-prompt")).toBeNull();
  });

  it("le choix d'un format ouvre le témoignage dans ce format", async () => {
    mockApi();
    player.current = teaching;
    heard.sec = 500;
    const choose = vi.fn();
    render(
      <>
        <TestimonyPromptWatcher />
        <TestimonyPromptCard teachingId="t1" onChoose={choose} />
      </>,
    );
    await act(async () => undefined);
    fireEvent.click(screen.getByRole("button", { name: "Vidéo" }));
    expect(choose).toHaveBeenCalledWith("VIDEO");
    expect(screen.queryByTestId("testimony-prompt")).toBeNull();
  });
});

describe("droit de témoigner dans la feuille", () => {
  it("moins de 80 % : « Encore X % à écouter », puis « J'étais présent au culte » débloque", async () => {
    mockApi(LOCKED);
    const dialog = await openSheet();
    expect(within(dialog).getByText("Encore 30 % à écouter pour témoigner")).toBeTruthy();
    expect(within(dialog).queryByRole("tab")).toBeNull();
    fireEvent.click(within(dialog).getByRole("button", { name: "J’étais présent(e) au culte" }));
    expect(within(dialog).getByText(/Vous étiez présent\(e\) au culte/)).toBeTruthy();
    expect(within(dialog).getAllByRole("tab")).toHaveLength(3);

    fireEvent.click(within(dialog).getByRole("button", { name: "M'a consolé" }));
    fireEvent.change(within(dialog).getByLabelText("Racontez en quelques mots (facultatif)"), {
      target: { value: "J'étais au culte et ce message m'a consolé." },
    });
    await act(async () => {
      fireEvent.click(within(dialog).getByRole("button", { name: "Envoyer" }));
    });
    expect(sentBody()).toMatchObject({ reasons: ["CONSOLED"], attendedService: true, testimony: "J'étais au culte et ce message m'a consolé." });
  });

  it("verrouillé : seule la réaction « m'a aidé » part, sans témoignage", async () => {
    mockApi(LOCKED);
    const dialog = await openSheet();
    fireEvent.click(within(dialog).getByRole("button", { name: "M'a fortifié" }));
    await act(async () => {
      fireEvent.click(within(dialog).getByRole("button", { name: "Envoyer" }));
    });
    expect(sentBody()).toEqual({ reasons: ["STRENGTHENED"], testimony: null });
  });

  it("série : mentionne l'épisode retenu", async () => {
    mockApi({ ...ELIGIBLE, episode: { id: "e2", title: "Épisode 2", episodeNumber: 2, listenedPercent: 90 } } as typeof ELIGIBLE);
    const dialog = await openSheet("TEXT", { kind: "series", id: "s1" } as never);
    expect(within(dialog).getByText(/Épisode 2/)).toBeTruthy();
    expect(api).toHaveBeenCalledWith("series/s1/testimony-eligibility", expect.anything());
  });
});

/** Enregistre 5 s, puis termine. */
async function record(dialog: HTMLElement) {
  vi.useFakeTimers({ toFake: ["Date", "setInterval", "clearInterval", "setTimeout", "clearTimeout"] });
  await act(async () => {
    fireEvent.click(within(dialog).getByRole("button", { name: "Enregistrer" }));
    await vi.advanceTimersByTimeAsync(10);
  });
  await act(async () => {
    await vi.advanceTimersByTimeAsync(5000);
  });
  await act(async () => {
    fireEvent.click(within(dialog).getByRole("button", { name: "Terminer" }));
    await vi.advanceTimersByTimeAsync(10);
  });
  vi.useRealTimers();
}

describe("formulaire Note vocale", () => {
  it("enregistre, laisse réécouter, exige le consentement, n'offre pas l'anonymat, puis envoie", async () => {
    mockApi();
    const dialog = await openSheet("VOICE");
    expect(within(dialog).getByText(/2 minutes au maximum/)).toBeTruthy();
    // Pas d'anonymat pour la voix : explication à la place de l'interrupteur
    expect(within(dialog).queryByRole("switch")).toBeNull();
    expect(within(dialog).getByTestId("no-anonymous").textContent).toMatch(/Pas d’anonymat/);

    fireEvent.click(within(dialog).getByRole("button", { name: "M'a consolé" }));
    // Rien d'enregistré : refus doux
    await act(async () => {
      fireEvent.click(within(dialog).getByRole("button", { name: "Envoyer" }));
    });
    expect(within(dialog).getByText("Enregistrez d’abord votre note vocale ou votre vidéo.")).toBeTruthy();

    await record(dialog);
    expect(getUserMedia).toHaveBeenCalledWith({ audio: true });
    expect(stopTrack).toHaveBeenCalled(); // micro libéré
    // Réécoute avant envoi
    const player = within(dialog).getByTestId("review-player") as HTMLAudioElement;
    expect(player.getAttribute("src")).toBe("blob:local-preview");

    // Consentement obligatoire
    await act(async () => {
      fireEvent.click(within(dialog).getByRole("button", { name: "Envoyer" }));
    });
    expect(within(dialog).getByText(/Cochez la case/)).toBeTruthy();
    expect(api.mock.calls.some(([p]) => p === "testimonies/media")).toBe(false);

    fireEvent.click(within(dialog).getByRole("checkbox", { name: /Ma voix pourra être entendue par les fidèles si l’église publie mon témoignage/ }));
    await act(async () => {
      fireEvent.click(within(dialog).getByRole("button", { name: "Envoyer" }));
    });
    // 1) envoi du fichier (multipart)
    const upload = api.mock.calls.find(([p]) => p === "testimonies/media")!;
    const form = (upload[1] as { body: FormData }).body;
    expect(form.get("format")).toBe("VOICE");
    expect((form.get("file") as File).name).toMatch(/^temoignage\.webm$/);
    // 2) témoignage : consentement, jamais « anonymous »
    const body = sentBody()!;
    expect(body).toEqual({ reasons: ["CONSOLED"], format: "VOICE", mediaId: "media-1", consentMedia: true });
    expect("anonymous" in body).toBe(false);
    expect(screen.getByRole("status").textContent).toContain("relu par l’église");
  });

  it("recommencer efface l'enregistrement", async () => {
    mockApi();
    const dialog = await openSheet("VOICE");
    await record(dialog);
    fireEvent.click(within(dialog).getByRole("button", { name: "Recommencer" }));
    expect(within(dialog).queryByTestId("review-player")).toBeNull();
    expect(within(dialog).getByRole("button", { name: "Enregistrer" })).toBeTruthy();
  });

  it("micro refusé : message doux, rien n'est enregistré", async () => {
    mockApi();
    getUserMedia.mockRejectedValueOnce(new Error("NotAllowedError"));
    const dialog = await openSheet("VOICE");
    await act(async () => {
      fireEvent.click(within(dialog).getByRole("button", { name: "Enregistrer" }));
    });
    expect(within(dialog).getByText(/Autorisez-le dans votre navigateur/)).toBeTruthy();
    expect(FakeRecorder.instances).toHaveLength(0);
  });
});

describe("formulaire Vidéo", () => {
  it("90 s au maximum, vertical, consentement visage, pas d'anonymat", async () => {
    mockApi();
    const dialog = await openSheet("VIDEO");
    expect(within(dialog).getByText(/90 secondes au maximum/)).toBeTruthy();
    expect(within(dialog).queryByRole("switch")).toBeNull();

    fireEvent.click(within(dialog).getByRole("button", { name: "M'a libéré" }));
    await record(dialog);
    expect(getUserMedia).toHaveBeenCalledWith(expect.objectContaining({ audio: true, video: expect.objectContaining({ aspectRatio: { ideal: 9 / 16 } }) }));
    expect(within(dialog).getByTestId("review-player").tagName).toBe("VIDEO");

    fireEvent.click(within(dialog).getByRole("checkbox", { name: /Mon visage pourra être vu par les fidèles/ }));
    api.mockImplementation(async (path: string, opts?: { method?: string }) => {
      if (path === "testimonies/media") return { id: "media-2", format: "VIDEO", status: "PROCESSING", durationSec: 5 };
      if (path.endsWith("/impact") && opts?.method === "POST") return { helped: true, helpedCount: 1, testimony: { id: "x2", status: "PENDING" } };
      return ELIGIBLE;
    });
    await act(async () => {
      fireEvent.click(within(dialog).getByRole("button", { name: "Envoyer" }));
    });
    expect(sentBody()).toEqual({ reasons: ["FREED"], format: "VIDEO", mediaId: "media-2", consentMedia: true });
  });

  it("l'enregistrement s'arrête seul à 90 s", async () => {
    mockApi();
    const dialog = await openSheet("VIDEO");
    vi.useFakeTimers({ toFake: ["Date", "setInterval", "clearInterval", "setTimeout", "clearTimeout"] });
    await act(async () => {
      fireEvent.click(within(dialog).getByRole("button", { name: "Enregistrer" }));
      await vi.advanceTimersByTimeAsync(10);
    });
    expect(within(dialog).getByText(/0:00 \/ 1:30/)).toBeTruthy();
    await act(async () => {
      await vi.advanceTimersByTimeAsync(91_000);
    });
    vi.useRealTimers();
    expect(FakeRecorder.instances[0].state).toBe("inactive");
    expect(within(dialog).getByTestId("review-player")).toBeTruthy();
  });

  it("anonymat : l'écrit le propose, pas la vidéo", async () => {
    mockApi();
    const dialog = await openSheet("TEXT");
    expect(within(dialog).getByRole("switch", { name: /Publier anonymement/ })).toBeTruthy();
    fireEvent.click(within(dialog).getByRole("tab", { name: "Vidéo" }));
    expect(within(dialog).queryByRole("switch")).toBeNull();
    fireEvent.click(within(dialog).getByRole("tab", { name: "Écrire" }));
    expect(within(dialog).getByRole("switch", { name: /Publier anonymement/ })).toBeTruthy();
  });
});

describe("affichage public", () => {
  const base = (patch: Partial<TestimonyPublic>): TestimonyPublic => ({
    id: "tm1",
    text: "",
    reasons: ["CONSOLED"],
    author: { displayName: "Awa" },
    createdAt: "2026-12-14T10:00:00.000Z",
    teaching: teaching as Teaching,
    ...patch,
  });

  it("note vocale : petit lecteur avec forme d'onde et durée", () => {
    render(<TestimonyCard t={base({ format: "VOICE", media: { id: "m1", format: "VOICE", status: "READY", durationSec: 42, url: "https://files/v.m4a" } })} now={new Date("2026-12-15T09:00:00Z")} />);
    const voice = screen.getByTestId("voice-player");
    expect(within(voice).getByText("0:42")).toBeTruthy();
    const play = within(voice).getByRole("button", { name: "Écouter la note vocale de Awa" });
    fireEvent.click(play);
    expect(HTMLMediaElement.prototype.play).toHaveBeenCalled();
    // Aucune citation vide pour un témoignage sans texte
    expect(screen.queryByRole("blockquote")).toBeNull();
  });

  it("vidéo : carte verticale qui se lit en plein écran", () => {
    render(<TestimonyCard t={base({ format: "VIDEO", media: { id: "m2", format: "VIDEO", status: "READY", durationSec: 75, url: "https://files/v.mp4" } })} now={new Date("2026-12-15T09:00:00Z")} />);
    const card = screen.getByTestId("video-card");
    expect(within(card).getByText("1:15")).toBeTruthy();
    fireEvent.click(card);
    const full = screen.getByRole("dialog", { name: "Vidéo de Awa" });
    const video = within(full).getByTestId("fullscreen-video") as HTMLVideoElement;
    expect(video.getAttribute("src")).toBe("https://files/v.mp4");
    expect(video.autoplay).toBe(true);
    fireEvent.keyDown(document, { key: "Escape" });
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("série : mentionne la série du témoignage", () => {
    render(<TestimonyCard t={base({ text: "Ce message m'a consolé.", series: { id: "s1", title: "Tenir bon" } })} now={new Date("2026-12-15T09:00:00Z")} />);
    expect(screen.getByText(/Tenir bon/)).toBeTruthy();
  });

  it("en anglais", async () => {
    const { setTestLocale } = await import("@/test/intl");
    setTestLocale("en");
    render(<TestimonyCard t={base({ format: "VOICE", media: { id: "m1", format: "VOICE", status: "READY", durationSec: 42, url: "https://files/v.m4a" } })} now={new Date("2026-12-15T09:00:00Z")} />);
    expect(screen.getByRole("button", { name: "Play Awa’s voice note" })).toBeTruthy();
  });
});

describe("changement de format", () => {
  it("passer de la voix à la vidéo efface l'enregistrement et le consentement", async () => {
    mockApi();
    const dialog = await openSheet("VOICE");
    await record(dialog);
    fireEvent.click(within(dialog).getByRole("checkbox"));
    expect(within(dialog).getByTestId("review-player")).toBeTruthy();
    fireEvent.click(within(dialog).getByRole("tab", { name: "Vidéo" }));
    expect(within(dialog).queryByTestId("review-player")).toBeNull();
    expect(within(dialog).getByRole("button", { name: "Enregistrer" })).toBeTruthy();
    expect((within(dialog).getByRole("checkbox") as HTMLInputElement).checked).toBe(false);
  });
});
