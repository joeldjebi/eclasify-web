// @vitest-environment jsdom
/** Contenus des serviteurs de Dieu : propriétaire d'un message (`servant`), cartes, page série, page serviteur, signalement. L'API est simulée. */
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { createTranslator } from "next-intl";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@/lib/errors";
import { teachingOwner, validReportReason, type ServantDetail } from "@/lib/servants";
import type { SeriesDetail, Teaching, TeachingServant } from "@/lib/types";
import { MESSAGES, setTestLocale } from "@/test/intl";
import { TeachingCard, TeachingRow } from "./Cards";
import { VideoCard } from "./feed/VideoCard";
import { ReportTeaching } from "./ReportTeaching";

const push = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }), usePathname: () => "/t/x", notFound: () => { throw new Error("NEXT_NOT_FOUND"); } }));
vi.mock("next/link", () => ({
  default: ({ href, children, ...rest }: { href: string; children: React.ReactNode; prefetch?: boolean }) => (
    <a href={href} {...{ ...rest, prefetch: undefined }}>
      {children}
    </a>
  ),
}));
vi.mock("next-intl/server", () => ({
  getTranslations: async (ns: string) => createTranslator({ locale: "fr", messages: MESSAGES.fr, namespace: ns as never }),
  getLocale: async () => "fr",
}));
const getServant = vi.fn();
const getTeachings = vi.fn();
const getSeries = vi.fn();
vi.mock("@/lib/api-server", () => ({
  getServant: (...a: unknown[]) => getServant(...a),
  getTeachings: (...a: unknown[]) => getTeachings(...a),
  getSeries: (...a: unknown[]) => getSeries(...a),
  isUuid: () => true,
}));
const session = { status: "authenticated" as "authenticated" | "guest", me: { firstName: "Jean", lastName: "K", avatarUrl: null } };
vi.mock("@/lib/client/hooks", async (orig) => ({
  ...(await orig<typeof import("@/lib/client/hooks")>()),
  useSession: () => session,
  usePlayer: () => ({ current: null, playing: false }),
}));
const api = vi.fn();
vi.mock("@/lib/client/session", async (orig) => ({ ...(await orig<typeof import("@/lib/client/session")>()), api: (...a: unknown[]) => api(...a) }));
const toast = vi.fn();
vi.mock("@/lib/client/toast", async (orig) => ({ ...(await orig<typeof import("@/lib/client/toast")>()), toast: (...a: unknown[]) => toast(...a) }));

beforeEach(() => {
  session.status = "authenticated";
  api.mockReset();
  toast.mockReset();
  push.mockReset();
  getServant.mockReset();
  getTeachings.mockReset();
  getSeries.mockReset();
  api.mockResolvedValue({});
  setTestLocale("fr");
});
afterEach(cleanup);

const SERVANT: TeachingServant = {
  id: "s1", slug: "prophete-jean-k", displayName: "Prophète Jean K.", photoUrl: "https://cdn.test/jean.jpg",
  type: { id: "t-prophete", slug: "prophete", name: "Prophète", namePlural: "Prophètes", iconKey: "flame" }, verified: true,
};
const ID = "49fb77fa-bc22-439c-a186-703f0c9c4b54";
const church = (patch: Partial<Teaching> = {}): Teaching => ({
  id: ID, title: "La croix", description: null, bibleReferences: [], episodeNumber: null, publishedAt: "2026-12-13T01:40:47.537Z", commentsEnabled: true,
  branch: { id: "b", name: "Yopougon", organization: { id: "o", name: "Assemblée Source de Vie", slug: "asv", acronym: "ASV", logoUrl: null } },
  preacher: { id: "p", firstName: "Grâce", lastName: "Bamba", name: "Grâce Bamba", title: null, avatarUrl: null },
  servant: null, themes: [], likeCount: 0, likedByMe: false, commentCount: 0, series: null, mediaKind: "AUDIO", durationSec: 600, coverUrl: null, ...patch,
});
/** Message d'une chaîne, tel que l'API le renvoie : organisation et prédicateur réécrits au nom du serviteur. */
const channel = (patch: Partial<Teaching> = {}): Teaching =>
  church({
    branch: { id: "b2", name: "Principale", organization: { id: "o2", name: "Prophète Jean K.", slug: "servant-s1", acronym: null, logoUrl: SERVANT.photoUrl } },
    preacher: { id: "p2", firstName: null, lastName: null, name: "Prophète Jean K.", title: "Prophète", avatarUrl: SERVANT.photoUrl },
    servant: SERVANT,
    ...patch,
  });

describe("propriétaire d'un message", () => {
  it("serviteur : nom, photo et type, lien vers sa page (jamais une page église ni pasteur)", () => {
    const o = teachingOwner(channel());
    expect(o).toMatchObject({ name: "Prophète Jean K.", avatarUrl: SERVANT.photoUrl, href: "/serviteurs/prophete-jean-k", meta: "Prophète", metaAlways: "Prophète" });
  });
  it("église : pasteur puis sigle, lien vers le pasteur ; sans pasteur, lien vers l'église", () => {
    expect(teachingOwner(church())).toMatchObject({ name: "Grâce Bamba", href: "/p/p", meta: "ASV" });
    expect(teachingOwner(church({ preacher: null }))).toMatchObject({ name: "Assemblée Source de Vie", href: "/e/asv", meta: null, metaAlways: "ASV" });
    expect(teachingOwner(church({ servant: undefined })).servant).toBeNull();
  });
  it("motif de signalement : 3 à 500 caractères", () => {
    expect(validReportReason("ab")).toBe(false);
    expect(validReportReason("  abc ")).toBe(true);
    expect(validReportReason("x".repeat(501))).toBe(false);
  });
});

describe("cartes d'un message de serviteur", () => {
  it("carte : nom et type, sans doublon ni église", () => {
    render(<TeachingCard teaching={channel()} />);
    expect(screen.getByText("Prophète Jean K. · Prophète")).toBeTruthy();
    expect(screen.queryByText(/ASV/)).toBeNull();
  });
  it("ligne d'épisode : nom · type", () => {
    render(<TeachingRow teaching={channel()} />);
    expect(screen.getByText(/Prophète Jean K\. · Prophète/)).toBeTruthy();
  });
  it("carte vidéo : lien vers la page serviteur, menu « Voir le serviteur » sans page église", () => {
    const { container } = render(<VideoCard teaching={channel({ mediaKind: "VIDEO" })} />);
    const hrefs = [...container.querySelectorAll("a")].map((a) => a.getAttribute("href"));
    expect(hrefs).toContain("/serviteurs/prophete-jean-k");
    fireEvent.click(screen.getByRole("button", { name: /Plus d’actions|Plus d'actions|actions/i }));
    expect(screen.getByRole("menuitem", { name: /Voir le serviteur/ }).getAttribute("href")).toBe("/serviteurs/prophete-jean-k");
    expect([...container.querySelectorAll("a")].some((a) => (a.getAttribute("href") ?? "").startsWith("/e/"))).toBe(false);
  });
  it("carte d'une église : inchangée", () => {
    render(<TeachingCard teaching={church()} />);
    expect(screen.getByText("Grâce Bamba · ASV")).toBeTruthy();
  });
});

describe("page série d'un serviteur", () => {
  it("lie vers le serviteur (photo, nom, type) et non vers une église", async () => {
    const series: SeriesDetail = {
      id: ID, title: "Marcher par la foi", description: null, type: "PODCAST", servant: SERVANT,
      branch: { id: "b2", name: "Principale", organization: { id: "o2", name: "Prophète Jean K.", slug: "servant-s1", acronym: null, logoUrl: null } },
      teachings: [channel()],
    };
    getSeries.mockResolvedValue(series);
    const { default: Page } = await import("@/app/(app)/serie/[id]/page");
    const { container } = render(await Page({ params: Promise.resolve({ id: ID }) }));
    const header = container.querySelector("header")!;
    const link = [...header.querySelectorAll("a")].find((a) => /Prophète Jean K\. · Prophète/.test(a.textContent ?? ""))!;
    expect(link.getAttribute("href")).toBe("/serviteurs/prophete-jean-k");
    expect([...container.querySelectorAll("a")].some((a) => (a.getAttribute("href") ?? "").startsWith("/e/"))).toBe(false);
  });
});

describe("page publique d'un serviteur", () => {
  const detail = (patch: Partial<ServantDetail> = {}): ServantDetail => ({
    id: "s1", slug: "prophete-jean-k", displayName: "Prophète Jean K.", photoUrl: null, city: "Abidjan", country: { iso2: "CI", name: "Côte d’Ivoire" },
    type: SERVANT.type, verified: true, verifiedAt: "2026-12-10T00:00:00Z", followers: 12, bio: "Bio", links: {}, following: false, isMine: false,
    series: [{ id: "se1", title: "Marcher par la foi", description: null, type: "SERIES", episodeCount: 3, coverUrl: null, coverWideUrl: null }],
    podcasts: [{ id: "po1", title: "Le matin", description: null, type: "PODCAST", episodeCount: 1, coverUrl: null, coverWideUrl: null }],
    stats: { followers: 12, teachings: 5 }, ...patch,
  });
  it("messages (?servantId=), séries, podcasts et statistiques", async () => {
    getServant.mockResolvedValue(detail());
    getTeachings.mockResolvedValue({ items: [channel({ title: "Le chemin de la foi" })], total: 1, page: 1, limit: 24 });
    const { default: Page } = await import("@/app/(app)/serviteurs/[slug]/page");
    render(await Page({ params: Promise.resolve({ slug: "prophete-jean-k" }) }));
    expect(getTeachings).toHaveBeenCalledWith(expect.objectContaining({ servantId: "s1" }));
    expect(screen.getByText("5 messages")).toBeTruthy();
    expect(screen.getByRole("heading", { name: "Le chemin de la foi" })).toBeTruthy();
    expect(screen.getByRole("heading", { name: "Séries & podcasts" })).toBeTruthy();
    expect(screen.getByRole("heading", { name: "Marcher par la foi" })).toBeTruthy();
    expect(screen.getByRole("heading", { name: "Le matin" })).toBeTruthy();
    expect(screen.getByText("3 épisodes")).toBeTruthy();
  });
  it("sans message ni série : message vide, pas de section séries (API plus ancienne tolérée)", async () => {
    getServant.mockResolvedValue(detail({ series: undefined, podcasts: undefined, stats: undefined }));
    getTeachings.mockResolvedValue(null);
    const { default: Page } = await import("@/app/(app)/serviteurs/[slug]/page");
    render(await Page({ params: Promise.resolve({ slug: "prophete-jean-k" }) }));
    expect(screen.getByText("Aucun message publié pour le moment.")).toBeTruthy();
    expect(screen.queryByRole("heading", { name: "Séries & podcasts" })).toBeNull();
  });
});

describe("signaler ce message", () => {
  it("motif obligatoire (3 à 500) puis envoi, avec confirmation", async () => {
    api.mockResolvedValue({ reported: true });
    render(<ReportTeaching teachingId={ID} />);
    fireEvent.click(screen.getByRole("button", { name: "Signaler ce message" }));
    fireEvent.click(screen.getByRole("button", { name: "Envoyer le signalement" }));
    expect(screen.getByRole("alert").textContent).toMatch(/Expliquez/);
    expect(api).not.toHaveBeenCalled();
    fireEvent.change(screen.getByLabelText("Pourquoi signalez-vous ce message ?"), { target: { value: "  Enseignement trompeur " } });
    fireEvent.click(screen.getByRole("button", { name: "Envoyer le signalement" }));
    await waitFor(() => expect(api).toHaveBeenCalledWith(`catalog/teachings/${ID}/report`, { method: "POST", body: { reason: "Enseignement trompeur" }, auth: true }));
    await screen.findByText("Signalement envoyé");
    expect(toast).toHaveBeenCalledWith("Merci, votre signalement a bien été reçu.");
  });
  it("409 : « déjà signalé », sans erreur", async () => {
    api.mockRejectedValue(new ApiError(409, { message: "Déjà signalé" }));
    render(<ReportTeaching teachingId={ID} />);
    fireEvent.click(screen.getByRole("button", { name: "Signaler ce message" }));
    fireEvent.change(screen.getByLabelText("Pourquoi signalez-vous ce message ?"), { target: { value: "Propos choquants" } });
    fireEvent.click(screen.getByRole("button", { name: "Envoyer le signalement" }));
    await screen.findByText("Signalement envoyé");
    expect(toast).toHaveBeenCalledWith("Vous avez déjà signalé ce message.");
    expect(screen.queryByRole("alert")).toBeNull();
  });
  it("autre erreur (ex. son propre message) : message de l'API affiché, formulaire conservé", async () => {
    api.mockRejectedValue(new ApiError(400, { message: "Vous ne pouvez pas signaler votre propre message." }));
    render(<ReportTeaching teachingId={ID} />);
    fireEvent.click(screen.getByRole("button", { name: "Signaler ce message" }));
    fireEvent.change(screen.getByLabelText("Pourquoi signalez-vous ce message ?"), { target: { value: "Test" } });
    fireEvent.click(screen.getByRole("button", { name: "Envoyer le signalement" }));
    expect((await screen.findByRole("alert")).textContent).toMatch(/propre message/);
  });
  it("invité : demande la connexion, aucun appel", () => {
    session.status = "guest";
    render(<ReportTeaching teachingId={ID} />);
    fireEvent.click(screen.getByRole("button", { name: "Signaler ce message" }));
    expect(push).toHaveBeenCalledWith(expect.stringContaining("/connexion?next="));
    expect(api).not.toHaveBeenCalled();
  });
});
