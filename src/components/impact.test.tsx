// @vitest-environment jsdom
/**
 * « Ce message m'a aidé » et témoignages : l'API (développée en parallèle) est simulée ici,
 * aucun appel réseau.
 */
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@/lib/errors";
import type { ImpactSummary, Need, TestimonyPage, TestimonyPublic } from "@/lib/impact";
import type { Teaching } from "@/lib/types";
import { HelpedButton, ImpactProvider, ImpactSection } from "./impact/Impact";
import { HomeFeed, NeedsRow, TestimoniesRow } from "./feed/HomeFeed";

// Rangée « En direct » simulée (le vrai composant écoute les lives en temps réel)
vi.mock("./live/LiveRow", () => ({
  LiveRow: ({ initial }: { initial: unknown[] }) =>
    initial.length > 0 ? (
      <section aria-labelledby="en-direct">
        <h2 id="en-direct">En direct</h2>
      </section>
    ) : null,
}));

const push = vi.fn();
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push }),
  usePathname: () => "/t/t1",
}));

vi.mock("next/link", () => ({
  default: ({ href, children, ...rest }: { href: string; children: React.ReactNode; prefetch?: boolean }) => (
    <a href={href} {...{ ...rest, prefetch: undefined }}>
      {children}
    </a>
  ),
}));

const session = { status: "authenticated" as "authenticated" | "guest", me: null };
vi.mock("@/lib/client/hooks", async (orig) => ({
  ...(await orig<typeof import("@/lib/client/hooks")>()),
  useSession: () => session,
}));

const api = vi.fn();
vi.mock("@/lib/client/session", async (orig) => ({
  ...(await orig<typeof import("@/lib/client/session")>()),
  api: (...args: unknown[]) => api(...args),
}));

const toast = vi.fn();
vi.mock("@/lib/client/toast", async (orig) => ({
  ...(await orig<typeof import("@/lib/client/toast")>()),
  toast: (...args: unknown[]) => toast(...args),
}));

beforeEach(() => {
  session.status = "authenticated";
  api.mockReset();
  push.mockReset();
  toast.mockReset();
});
afterEach(cleanup);

const teaching = (patch: Partial<Teaching> = {}): Teaching => ({
  id: "t1",
  title: "La paix au milieu de l'orage",
  description: null,
  bibleReferences: [],
  episodeNumber: null,
  publishedAt: "2026-12-10T10:00:00.000Z",
  commentsEnabled: true,
  branch: { id: "b", name: "Cocody", organization: { id: "o", name: "Église Source de Vie", slug: "esv", acronym: "ESV", logoUrl: null } },
  preacher: { id: "p", firstName: "Grâce", lastName: "Bamba", name: "Grâce Bamba", title: null, avatarUrl: null },
  themes: [],
  likeCount: 0,
  likedByMe: false,
  commentCount: 0,
  helpedCount: 14,
  series: null,
  mediaKind: "AUDIO",
  durationSec: 1800,
  ...patch,
});

const testimony = (id: string, patch: Partial<TestimonyPublic> = {}): TestimonyPublic => ({
  id,
  text: "J'étais à bout après la perte de mon emploi. Ce message m'a redonné la paix.",
  reasons: ["CONSOLED", "STRENGTHENED"],
  author: { displayName: "Aya" },
  createdAt: "2026-12-14T09:00:00.000Z",
  teaching: teaching(),
  ...patch,
});

const EMPTY: ImpactSummary = { helpedCount: 14, reasons: { CONSOLED: 9, STRENGTHENED: 5 }, mine: null };

function renderPage(initial: ImpactSummary = EMPTY, testimonies: TestimonyPage | null = null) {
  return render(
    <ImpactProvider teachingId="t1" initial={initial}>
      <HelpedButton />
      <ImpactSection initial={testimonies} now="2026-12-15T09:00:00.000Z" />
    </ImpactProvider>,
  );
}

const ELIGIBLE = { eligible: true, listenedPercent: 100, requiredPercent: 80, reason: "ELIGIBLE", hasTestimony: false, canClaimAttendance: false };

/** Le résumé personnel est rechargé à la connexion : on le simule. */
function mockSummary(s: ImpactSummary, eligibility: Record<string, unknown> | null = ELIGIBLE) {
  api.mockImplementation(async (path: string, opts?: { method?: string }) => {
    if (path === "teachings/t1/impact" && !opts?.method) return s;
    if (path === "teachings/t1/testimony-eligibility" && eligibility) return eligibility;
    throw new Error(`appel inattendu : ${opts?.method ?? "GET"} ${path}`);
  });
}

describe("bouton « Ce message m'a aidé »", () => {
  it("invité : invite à se connecter (flux existant), sans ouvrir la feuille", async () => {
    session.status = "guest";
    renderPage();
    fireEvent.click(screen.getByRole("button", { name: "Ce message m'a aidé, 14 personnes" }));
    expect(push).toHaveBeenCalledWith("/connexion?next=%2Ft%2Ft1");
    expect(toast).toHaveBeenCalledWith(expect.stringMatching(/Connectez-vous/));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(api).not.toHaveBeenCalled();
  });

  it("feuille : 1 à 3 raisons, témoignage facultatif 20–500 avec compteur, anonyme, charte, puis merci", async () => {
    mockSummary(EMPTY);
    renderPage();
    await act(async () => undefined);
    const btn = screen.getByRole("button", { name: "Ce message m'a aidé, 14 personnes" });
    expect(btn.getAttribute("aria-pressed")).toBe("false");
    fireEvent.click(btn);
    await act(async () => undefined); // droit de témoigner vérifié

    const dialog = screen.getByRole("dialog", { name: "Qu'est-ce que ce message a fait pour vous ?" });
    const send = within(dialog).getByRole("button", { name: "Envoyer" }) as HTMLButtonElement;
    expect(send.disabled).toBe(true);

    for (const r of ["M'a consolé", "M'a fortifié", "M'a libéré"]) fireEvent.click(within(dialog).getByRole("button", { name: r }));
    // 3 au plus : les autres raisons se désactivent
    expect((within(dialog).getByRole("button", { name: "A répondu à ma question" }) as HTMLButtonElement).disabled).toBe(true);
    fireEvent.click(within(dialog).getByRole("button", { name: "M'a libéré" }));

    const text = within(dialog).getByLabelText("Racontez en quelques mots (facultatif)");
    fireEvent.change(text, { target: { value: "Trop court" } });
    expect(within(dialog).getByText("10 / 500")).toBeTruthy();
    fireEvent.click(send);
    expect(within(dialog).getByText(/Encore 10 caractères/)).toBeTruthy();
    expect(api.mock.calls.some(([, o]) => (o as { method?: string } | undefined)?.method === "POST")).toBe(false); // rien d'envoyé

    fireEvent.change(text, { target: { value: "Ce message m'a consolé après le décès de ma mère." } });
    const anon = within(dialog).getByRole("switch", { name: /Publier anonymement/ });
    fireEvent.click(anon);
    expect(anon.getAttribute("aria-checked")).toBe("true");

    // Charte : texte de l'API, sinon repli en dur
    api.mockRejectedValueOnce(new ApiError(0));
    await act(async () => {
      fireEvent.click(within(dialog).getByRole("button", { name: "Lire la charte" }));
    });
    expect(within(dialog).getByText(/relit chaque témoignage/)).toBeTruthy();

    api.mockResolvedValueOnce({ helped: true, helpedCount: 15, testimony: { id: "x1", status: "PENDING" } });
    await act(async () => {
      fireEvent.click(send);
    });
    expect(api).toHaveBeenLastCalledWith("teachings/t1/impact", {
      method: "POST",
      auth: true,
      body: { reasons: ["CONSOLED", "STRENGTHENED"], testimony: "Ce message m'a consolé après le décès de ma mère.", anonymous: true },
    });
    expect(screen.getByRole("status").textContent).toContain("Votre témoignage sera relu par l'église avant d'être publié.");

    fireEvent.click(screen.getByRole("button", { name: "Fermer" }));
    const after = screen.getByRole("button", { name: "Ce message m'a aidé, 15 personnes" });
    expect(after.getAttribute("aria-pressed")).toBe("true");
    // Statut visible ensuite, modifiable ou retirable
    expect(screen.getByText("En relecture")).toBeTruthy();
    expect(screen.getByRole("button", { name: /Modifier/ })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Retirer" })).toBeTruthy();
  });

  it.each([
    [403, /^Vous faites partie de l'équipe de cette église/],
    [429, /beaucoup partagé aujourd'hui/],
  ])("erreur %i : message bienveillant dans la feuille", async (status, msg) => {
    mockSummary({ ...EMPTY, helpedCount: 0, reasons: {} }, status === 403 ? { ...ELIGIBLE, eligible: false, reason: "STAFF" } : ELIGIBLE);
    renderPage({ ...EMPTY, helpedCount: 0, reasons: {} });
    await act(async () => undefined);
    fireEvent.click(screen.getByRole("button", { name: "Ce message m'a aidé" }));
    await act(async () => undefined);
    const dialog = screen.getByRole("dialog");
    fireEvent.click(within(dialog).getByRole("button", { name: "M'a fait avancer" }));
    api.mockRejectedValueOnce(new ApiError(status, { message: "Forbidden" }));
    await act(async () => {
      fireEvent.click(within(dialog).getByRole("button", { name: "Envoyer" }));
    });
    expect(within(dialog).getByRole("status").textContent).toMatch(msg);
  });
});

describe("section des témoignages", () => {
  it("cachée tant qu'il n'y a rien à montrer", async () => {
    session.status = "guest";
    const { container } = renderPage({ helpedCount: 0, reasons: {}, mine: null }, { items: [], nextCursor: null });
    expect(container.querySelector("#temoignages")).toBeNull();
  });

  it("titre, répartition, cartes citation (prénom ou « Un fidèle », date relative), Voir plus et Signaler", async () => {
    session.status = "guest";
    renderPage(EMPTY, { items: [testimony("a"), testimony("b", { author: { displayName: null } })], nextCursor: "c2" });
    expect(screen.getByRole("heading", { name: "Ce message a aidé 14 personnes" })).toBeTruthy();
    const breakdown = screen.getByRole("list", { name: "Ce que ce message a fait" });
    expect(breakdown.textContent).toBe("9 consolés5 fortifiés");
    expect(screen.getByText("Aya")).toBeTruthy();
    expect(screen.getByText("Un fidèle")).toBeTruthy();
    expect(screen.getAllByText("hier").length).toBe(2);

    api.mockResolvedValueOnce({ items: [testimony("c", { author: { displayName: "Koffi" } })], nextCursor: null });
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Voir plus" }));
    });
    expect(api).toHaveBeenCalledWith("teachings/t1/testimonies?limit=6&cursor=c2");
    expect(screen.getByText("Koffi")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Voir plus" })).toBeNull();

    // Signaler : demande la connexion à un invité
    fireEvent.click(screen.getByRole("button", { name: "Plus d'actions pour le témoignage de Koffi" }));
    fireEvent.click(screen.getByRole("menuitem", { name: /Signaler/ }));
    expect(push).toHaveBeenCalledWith("/connexion?next=%2Ft%2Ft1");
  });

  it("connecté : signale un témoignage avec un motif", async () => {
    mockSummary(EMPTY);
    renderPage(EMPTY, { items: [testimony("a")], nextCursor: null });
    await act(async () => undefined);
    fireEvent.click(screen.getByRole("button", { name: "Plus d'actions pour le témoignage de Aya" }));
    fireEvent.click(screen.getByRole("menuitem", { name: /Signaler/ }));
    api.mockResolvedValueOnce({ reported: true });
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Propos blessants" }));
    });
    expect(api).toHaveBeenLastCalledWith("testimonies/a/report", { method: "POST", body: { reason: "Propos blessants" }, auth: true });
    expect(toast).toHaveBeenCalledWith(expect.stringMatching(/Merci/));
    expect(screen.getByText("Signalé")).toBeTruthy();
  });

  it("mon témoignage non retenu : motif visible, retrait possible", async () => {
    const mine: ImpactSummary = {
      helpedCount: 14,
      reasons: { CONSOLED: 9 },
      mine: { reasons: ["CONSOLED"], testimony: { id: "m", text: "Mon témoignage avec un nom.", status: "REJECTED", anonymous: false, rejectionReason: "Un nom de personne y figure." } },
    };
    mockSummary(mine);
    renderPage(EMPTY);
    await act(async () => undefined);
    expect(screen.getByText("Non retenu")).toBeTruthy();
    expect(screen.getByText(/Un nom de personne y figure\./)).toBeTruthy();
    api.mockResolvedValueOnce({ helped: false, helpedCount: 13 });
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Retirer" }));
    });
    expect(api).toHaveBeenLastCalledWith("teachings/t1/impact", { method: "DELETE", auth: true });
    expect(screen.getByRole("button", { name: "Ce message m'a aidé, 13 personnes" }).getAttribute("aria-pressed")).toBe("false");
    expect(screen.queryByText("Non retenu")).toBeNull();
  });
});

describe("accueil : besoins et témoignages", () => {
  const needs: Need[] = [
    { slug: "deuil", label: "Je traverse un deuil", shortLabel: "Deuil", icon: "cloud", themeSlug: "hope", teachingCount: 14 },
    { slug: "finances", label: "Mes finances", shortLabel: null, icon: "inconnue", themeSlug: "finance", teachingCount: 3 },
    { slug: "doute", label: "Je doute", shortLabel: "Doute", icon: "help", themeSlug: "vide", teachingCount: 0 },
  ];
  const pageOf = (slug: string, total: number) => ({
    items: Array.from({ length: Math.min(total, 11) }, (_, i) => teaching({ id: `${slug}-${i + 1}`, title: `Message ${slug} ${i + 1}` })),
    total,
    page: 1,
    limit: 11,
  });

  it("« Pour ce que vous vivez » : un onglet par besoin (libellé court), besoins vides écartés", () => {
    render(<NeedsRow needs={needs} initial={{ themeSlug: "hope", page: pageOf("hope", 14) }} />);
    expect(screen.getByRole("heading", { name: "Pour ce que vous vivez" })).toBeTruthy();
    const tabs = screen.getAllByRole("tab");
    expect(tabs.map((t) => t.textContent)).toEqual(["Deuil", "Mes finances"]);
    expect(tabs[0].getAttribute("aria-selected")).toBe("true");
    expect(tabs[1].getAttribute("aria-selected")).toBe("false");
    // Premier onglet servi par la page : aucun appel
    expect(api).not.toHaveBeenCalled();
  });

  it("plus de 10 messages : 10 cartes puis « Voir tout » vers la page du thème", () => {
    render(<NeedsRow needs={needs} initial={{ themeSlug: "hope", page: pageOf("hope", 14) }} />);
    const panel = document.getElementById("besoins-messages")!;
    expect(within(panel).getAllByRole("listitem")).toHaveLength(11);
    expect(within(panel).queryByText("Message hope 11")).toBeNull();
    const seeAll = within(panel).getByRole("link", { name: /Voir tout : Je traverse un deuil \(14 messages\)/ });
    expect(seeAll.getAttribute("href")).toBe("/theme/hope");
  });

  it("changer d'onglet : chargement (cartes fantômes), puis 3 messages sans « Voir tout »", async () => {
    let resolve: (v: unknown) => void = () => undefined;
    api.mockImplementation((path: string) => {
      expect(path).toBe("catalog/teachings?theme=finance&limit=11");
      return new Promise((r) => (resolve = r));
    });
    render(<NeedsRow needs={needs} initial={{ themeSlug: "hope", page: pageOf("hope", 14) }} />);
    fireEvent.click(screen.getByRole("tab", { name: /Mes finances/ }));
    const panel = document.getElementById("besoins-messages")!;
    expect(panel.getAttribute("aria-busy")).toBe("true");
    expect(panel.querySelectorAll("[data-skeleton]").length).toBe(4);
    expect(screen.getByRole("tab", { name: /Mes finances/ }).getAttribute("aria-selected")).toBe("true");
    await act(async () => resolve(pageOf("finance", 3)));
    expect(panel.getAttribute("aria-busy")).toBeNull();
    expect(within(panel).getAllByRole("listitem")).toHaveLength(3);
    expect(within(panel).queryByText(/Voir tout/)).toBeNull();
    // Retour au premier onglet : déjà chargé, aucun nouvel appel
    fireEvent.click(screen.getByRole("tab", { name: /Deuil/ }));
    expect(api).toHaveBeenCalledTimes(1);
    expect(within(panel).getByRole("link", { name: /Voir tout/ })).toBeTruthy();
  });

  it("exactement 10 messages : pas de « Voir tout »", () => {
    render(<NeedsRow needs={needs} initial={{ themeSlug: "hope", page: pageOf("hope", 10) }} />);
    const panel = document.getElementById("besoins-messages")!;
    expect(within(panel).getAllByRole("listitem")).toHaveLength(10);
    expect(within(panel).queryByText(/Voir tout/)).toBeNull();
  });

  it("onglet sans message (nombre inconnu) : message sobre ; erreur : Réessayer", async () => {
    api.mockRejectedValueOnce(new Error("réseau")).mockResolvedValueOnce(pageOf("x", 0));
    render(<NeedsRow needs={[{ slug: "x", label: "Autre", themeSlug: "x" }]} />);
    await waitFor(() => expect(screen.getByText(/prennent un peu de temps/)).toBeTruthy());
    fireEvent.click(screen.getByRole("button", { name: "Réessayer" }));
    await waitFor(() => expect(screen.getByText("Pas encore de message pour ce besoin.")).toBeTruthy());
  });

  it("flèches du clavier : onglet suivant", () => {
    api.mockResolvedValue(pageOf("finance", 3));
    render(<NeedsRow needs={needs} initial={{ themeSlug: "hope", page: pageOf("hope", 14) }} />);
    fireEvent.keyDown(screen.getByRole("tab", { name: /Deuil/ }), { key: "ArrowRight" });
    expect(screen.getByRole("tab", { name: /Mes finances/ }).getAttribute("aria-selected")).toBe("true");
  });

  it("aucun besoin non vide : la section disparaît", () => {
    const { container } = render(<NeedsRow needs={[needs[2]]} />);
    expect(container.innerHTML).toBe("");
  });

  it("rangées vides : rien ne s'affiche", () => {
    const { container } = render(
      <>
        <NeedsRow needs={[]} />
        <TestimoniesRow items={[]} />
      </>,
    );
    expect(container.innerHTML).toBe("");
  });

  it("« Ce message a touché des vies » : citation, raisons, prénom, puis la prédication", () => {
    render(<TestimoniesRow items={[testimony("a"), testimony("b", { author: null, text: "Libéré de la peur grâce à ce message." })]} />);
    expect(screen.getByRole("heading", { name: "Ce message a touché des vies" })).toBeTruthy();
    expect(screen.getAllByText("Consolé · Fortifié").length).toBe(2);
    expect(screen.getByText("Un fidèle")).toBeTruthy();
    const link = screen.getByRole("link", { name: /Témoignage de Aya/ });
    expect(link.getAttribute("href")).toBe("/t/t1");
    expect(screen.getAllByRole("button", { name: "Écouter : La paix au milieu de l'orage" }).length).toBe(2);
  });

  it("les directs passent toujours en premier, au-dessus de « À la une » et des témoignages", () => {
    session.status = "guest";
    api.mockResolvedValue({ items: [], total: 0, page: 1, limit: 20 });
    const live = { id: "l1", status: "LIVE" };
    render(
      <HomeFeed
        seed="s"
        initial={{ items: [teaching()], total: 1, page: 1, limit: 20 }}
        themes={[]}
        shorts={[]}
        collections={[]}
        lives={[live] as never}
        featured={[teaching({ id: "t2" })]}
        testimonies={[testimony("a")]}
        renderedAt="2026-12-15T09:00:00.000Z"
      />,
    );
    const titles = screen.getAllByRole("heading", { level: 2 }).map((h) => h.textContent);
    expect(titles[0]).toBe("En direct");
    // juste au-dessus de « À la une »
    expect(titles[1]).toBe("À la une");
    expect(titles.indexOf("Ce message a touché des vies")).toBeGreaterThan(titles.indexOf("À la une"));
  });

  it("les directs n'apparaissent que dans la vue « Tout » (pas en Audio ni en Vidéo)", async () => {
    session.status = "guest";
    api.mockResolvedValue({ items: [], total: 0, page: 1, limit: 20 });
    render(
      <HomeFeed
        seed="s"
        initial={{ items: [teaching()], total: 1, page: 1, limit: 20 }}
        themes={[]}
        shorts={[]}
        collections={[]}
        lives={[{ id: "l1", status: "LIVE" }] as never}
        featured={[teaching({ id: "t2" })]}
        testimonies={[]}
        renderedAt="2026-12-15T09:00:00.000Z"
      />,
    );
    expect(screen.getByRole("heading", { name: "En direct" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Audio" }));
    await waitFor(() => expect(screen.queryByRole("heading", { name: "En direct" })).toBeNull());
  });
});
