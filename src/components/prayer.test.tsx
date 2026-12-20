// @vitest-environment jsdom
/** Demande de prière, message d'aide, mur et « Mes demandes » : l'API est simulée (aucun appel réseau). */
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@/lib/errors";
import type { MyPrayer, WallPost } from "@/lib/prayer";
import { setTestLocale } from "@/test/intl";
import { DistressHelp } from "./prayer/DistressHelp";
import { MyPrayers } from "./prayer/MyPrayers";
import { PrayerForm } from "./prayer/PrayerForm";
import { PrayerWallFeed } from "./prayer/PrayerWall";

const push = vi.fn();
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push }),
  usePathname: () => "/mur-de-priere",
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
  useApi: (path: string | null) => {
    if (path === "me/prayer-requests/churches")
      return { data: { items: [{ id: "o1", name: "Église Source de Vie", slug: "esv" }] }, error: null, loading: false, reload: vi.fn(), setData: vi.fn() };
    if (path === "catalog/needs")
      return { data: { items: [{ slug: "deuil", label: "Je traverse un deuil", shortLabel: "Deuil" }] }, error: null, loading: false, reload: vi.fn(), setData: vi.fn() };
    return { data: null, error: null, loading: false, reload: vi.fn(), setData: vi.fn() };
  },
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

const created = (patch = {}) => ({ id: "r1", status: "RECEIVED", createdAt: "2026-12-15T10:00:00Z", wallPost: null, distress: false, helpLines: [], ...patch });

const fillText = (text: string) => fireEvent.change(screen.getByLabelText("Votre demande"), { target: { value: text } });
const lastBody = () => (api.mock.calls.find((c) => c[0] === "me/prayer-requests" && (c[1] as { method?: string })?.method === "POST")?.[1] as { body: Record<string, unknown> }).body;

describe("formulaire « Demander la prière »", () => {
  it("affiche la phrase de confiance, selon la visibilité choisie", () => {
    render(<PrayerForm />);
    expect(screen.getByText(/n’est vue que par le pasteur et les administrateurs de l’église\. Elle n’est jamais publiée sans votre accord/)).toBeTruthy();
    fireEvent.click(screen.getByLabelText(/L’équipe de prière aussi/));
    expect(screen.getByText(/le pasteur, les administrateurs et l’équipe de prière de l’église/)).toBeTruthy();
  });

  it("envoie la demande : église par défaut suivie, sujet « Autre », sans mur ni contact", async () => {
    api.mockResolvedValue(created());
    render(<PrayerForm />);
    fillText("Priez pour la santé de ma mère");
    fireEvent.click(screen.getByRole("button", { name: "Envoyer ma demande" }));
    await screen.findByText("Votre demande a été envoyée");
    expect(lastBody()).toMatchObject({ organizationId: "o1", needSlug: null, text: "Priez pour la santé de ma mère", anonymous: false, contactMe: false, shareOnWall: false });
    expect(screen.queryByText("Vous n’êtes pas seul(e)")).toBeNull();
  });

  it("anonymat : « Recontactez-moi » est désactivé et n'est jamais envoyé", async () => {
    api.mockResolvedValue(created());
    render(<PrayerForm />);
    fireEvent.click(screen.getByLabelText(/Recontactez-moi/));
    expect(screen.getByRole("radiogroup", { name: "Comment ?" })).toBeTruthy();
    fireEvent.click(screen.getByLabelText(/Rester anonyme/));
    const contact = screen.getByLabelText(/Recontactez-moi/) as HTMLInputElement;
    expect(contact.disabled).toBe(true);
    expect(contact.checked).toBe(false);
    expect(screen.queryByRole("radiogroup", { name: "Comment ?" })).toBeNull();
    fillText("Une demande discrète");
    fireEvent.click(screen.getByRole("button", { name: "Envoyer ma demande" }));
    await screen.findByText("Votre demande a été envoyée");
    expect(lastBody()).toMatchObject({ anonymous: true, contactMe: false });
    expect(lastBody()).not.toHaveProperty("contactChannel");
  });

  it("recontactez-moi : choix appel ou WhatsApp", async () => {
    api.mockResolvedValue(created());
    render(<PrayerForm />);
    fireEvent.click(screen.getByLabelText(/Recontactez-moi/));
    fireEvent.click(screen.getByRole("radio", { name: "Par WhatsApp" }));
    fillText("Priez pour mon travail");
    fireEvent.click(screen.getByRole("button", { name: "Envoyer ma demande" }));
    await screen.findByText("Votre demande a été envoyée");
    expect(lastBody()).toMatchObject({ contactMe: true, contactChannel: "WHATSAPP" });
  });

  it("mur : résumé retenu par les filtres, en attente de vérification par l’église", async () => {
    api.mockResolvedValue(created({ wallPost: { id: "w2", status: "PENDING" } }));
    render(<PrayerForm />);
    fillText("Appelez-moi");
    fireEvent.click(screen.getByLabelText(/Partager aussi sur le mur de prière/));
    fireEvent.click(screen.getByRole("button", { name: "Envoyer ma demande" }));
    await screen.findByText("Votre version publique apparaîtra sur le mur après vérification par l’église.");
  });

  it("mur : version publique pré-remplie et modifiable, seule celle-ci est envoyée", async () => {
    api.mockResolvedValue(created({ wallPost: { id: "w1", status: "APPROVED" } }));
    render(<PrayerForm />);
    fillText("Texte privé détaillé");
    fireEvent.click(screen.getByLabelText(/Partager aussi sur le mur de prière/));
    const wall = screen.getByLabelText("Version publique") as HTMLTextAreaElement;
    expect(wall.value).toBe("Texte privé détaillé");
    fireEvent.change(wall, { target: { value: "Priez pour ma famille" } });
    fireEvent.click(screen.getByRole("button", { name: "Envoyer ma demande" }));
    await screen.findByText("Votre version publique est déjà sur le mur de prière.");
    expect(lastBody()).toMatchObject({ text: "Texte privé détaillé", shareOnWall: true, wallText: "Priez pour ma famille" });
  });

  it("détresse : message d'aide doux avec les numéros du pays", async () => {
    api.mockResolvedValue(created({ distress: true, helpLines: [{ label: "Ligne d’écoute", phone: "0000" }] }));
    render(<PrayerForm />);
    fillText("Je veux mourir");
    fireEvent.click(screen.getByRole("button", { name: "Envoyer ma demande" }));
    const note = await screen.findByRole("note");
    expect(within(note).getByText("Vous n’êtes pas seul(e)")).toBeTruthy();
    const link = within(note).getByRole("link", { name: /Appeler Ligne d’écoute : 0000/ });
    expect(link.getAttribute("href")).toBe("tel:0000");
  });

  it("détresse sans numéro configuré : conseille les urgences locales, n'invente rien", () => {
    render(<DistressHelp lines={[]} />);
    expect(screen.getByText(/appelez dès maintenant les urgences de votre pays ou une personne de confiance/)).toBeTruthy();
    expect(screen.queryByRole("link")).toBeNull();
  });

  it("affiche l'erreur de l'API (limite de 3 par jour) sans perdre le texte", async () => {
    api.mockRejectedValue(new ApiError(429, { message: "Vous avez envoyé 3 demandes de prière aujourd’hui. Vous pourrez en envoyer une nouvelle demain." }));
    render(<PrayerForm />);
    fillText("Une quatrième demande");
    fireEvent.click(screen.getByRole("button", { name: "Envoyer ma demande" }));
    expect((await screen.findByRole("alert")).textContent).toMatch(/déjà envoyé 3 demandes aujourd’hui/);
    expect((screen.getByLabelText("Votre demande") as HTMLTextAreaElement).value).toBe("Une quatrième demande");
  });

  it("refuse un texte vide ou trop long avant tout envoi", () => {
    render(<PrayerForm />);
    fireEvent.click(screen.getByRole("button", { name: "Envoyer ma demande" }));
    expect(screen.getByRole("alert").textContent).toBe("Écrivez votre demande de prière.");
    fillText("x".repeat(501));
    fireEvent.click(screen.getByRole("button", { name: "Envoyer ma demande" }));
    expect(screen.getByRole("alert").textContent).toMatch(/500 caractères/);
    expect(api).not.toHaveBeenCalled();
  });

  it("invité : invitation à se connecter, pas de formulaire", () => {
    session.status = "guest";
    render(<PrayerForm />);
    expect(screen.getByText("Connectez-vous pour envoyer une demande")).toBeTruthy();
    expect(screen.queryByLabelText("Votre demande")).toBeNull();
    expect(screen.getByText(/n’est jamais publiée sans votre accord/)).toBeTruthy();
  });

  it("existe aussi en anglais", () => {
    setTestLocale("en");
    render(<PrayerForm />);
    expect(screen.getByRole("heading", { name: "Request prayer" })).toBeTruthy();
    expect(screen.getByText(/never published without your consent/)).toBeTruthy();
    expect(screen.getByLabelText(/Stay anonymous/)).toBeTruthy();
  });
});

const post = (patch: Partial<WallPost> = {}): WallPost => ({
  id: "w1",
  text: "Priez pour ma famille",
  displayName: "Wanda",
  organization: { id: "o1", name: "Église Source de Vie", slug: "esv" },
  prayCount: 2,
  prayedByMe: false,
  mine: false,
  createdAt: "2026-12-14T10:00:00Z",
  ...patch,
});

describe("mur de prière", () => {
  it("un invité lit le mur mais doit se connecter pour prier", async () => {
    session.status = "guest";
    api.mockResolvedValue({ items: [post()], nextCursor: null });
    render(<PrayerWallFeed />);
    expect(await screen.findByText("Priez pour ma famille")).toBeTruthy();
    expect(screen.getByText("Wanda")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Je prie 🙏" }));
    expect(push).toHaveBeenCalledWith("/connexion?next=%2Fmur-de-priere");
    expect(toast).toHaveBeenCalledWith("Connectez-vous pour prier avec eux.");
    expect(api).toHaveBeenCalledTimes(1); // seulement la lecture
  });

  it("« Je prie » met le compteur à jour, une seule fois par fidèle", async () => {
    api.mockResolvedValueOnce({ items: [post()], nextCursor: null }).mockResolvedValueOnce({ prayed: true, prayCount: 3 });
    render(<PrayerWallFeed />);
    const btn = await screen.findByRole("button", { name: "Je prie 🙏" });
    expect(screen.getByText("2 personnes prient")).toBeTruthy();
    fireEvent.click(btn);
    await screen.findByText("3 personnes prient");
    expect(api).toHaveBeenLastCalledWith("prayer-wall/w1/pray", expect.objectContaining({ method: "POST" }));
    await waitFor(() => expect(screen.getByRole("button", { name: "Je prie 🙏" }).getAttribute("aria-pressed")).toBe("true"));
    fireEvent.click(screen.getByRole("button", { name: "Je prie 🙏" }));
    expect(api).toHaveBeenCalledTimes(2);
  });

  it("signaler une publication", async () => {
    api.mockResolvedValueOnce({ items: [post()], nextCursor: null }).mockResolvedValueOnce({ reported: true });
    render(<PrayerWallFeed />);
    fireEvent.click(await screen.findByRole("button", { name: /Signaler/ }));
    await waitFor(() => expect(api).toHaveBeenLastCalledWith("prayer-wall/w1/report", expect.objectContaining({ method: "POST" })));
    expect(await screen.findByText("Merci, votre signalement a bien été reçu.")).toBeTruthy();
  });

  it("l'auteur peut retirer sa publication", async () => {
    api.mockResolvedValueOnce({ items: [post({ mine: true })], nextCursor: null }).mockResolvedValueOnce({ deleted: true });
    render(<PrayerWallFeed />);
    fireEvent.click(await screen.findByRole("button", { name: /Retirer/ }));
    await waitFor(() => expect(screen.queryByText("Priez pour ma famille")).toBeNull());
  });

  it("filtre par église et pagine avec « Voir plus »", async () => {
    api
      .mockResolvedValueOnce({ items: [post()], nextCursor: "c1" })
      .mockResolvedValueOnce({ items: [post({ id: "w2", text: "Pour mon travail" })], nextCursor: null });
    render(<PrayerWallFeed organizationId="o1" />);
    await screen.findByText("Priez pour ma famille");
    expect(api.mock.calls[0][0]).toContain("organizationId=o1");
    fireEvent.click(screen.getByRole("button", { name: "Voir plus" }));
    await screen.findByText("Pour mon travail");
    expect(api.mock.calls[1][0]).toContain("cursor=c1");
  });

  it("mur vide : message calme", async () => {
    api.mockResolvedValue({ items: [], nextCursor: null });
    render(<PrayerWallFeed />);
    expect(await screen.findByText("Le mur est calme pour le moment")).toBeTruthy();
  });
});

const mine = (patch: Partial<MyPrayer> = {}): MyPrayer => ({
  id: "r1",
  organization: { id: "o1", name: "Église Source de Vie", slug: "esv" },
  toIntercessors: false,
  intercessors: [],
  need: null,
  text: "Priez pour ma mère",
  visibility: "PASTOR_ONLY",
  anonymous: false,
  contactMe: false,
  contactChannel: null,
  status: "PRAYED",
  prayedCount: 3,
  lastPrayedAt: "2026-12-14T10:00:00Z",
  answeredAt: null,
  closedAt: null,
  createdAt: "2026-12-10T10:00:00Z",
  wallPost: null,
  ...patch,
});

describe("« Mes demandes de prière »", () => {
  it("affiche le suivi, le nombre de prières et la dernière prière", async () => {
    api.mockResolvedValue({ items: [mine()], nextCursor: null });
    render(<MyPrayers />);
    expect(await screen.findByText("Priez pour ma mère")).toBeTruthy();
    expect(screen.getByText(/Portée en prière 3 fois/)).toBeTruthy();
    expect(screen.getByText(/Dernière prière/)).toBeTruthy();
    expect(screen.getByText("L’église a prié")).toBeTruthy();
  });

  it("marque une demande comme exaucée : sans témoignage seulement par choix explicite", async () => {
    api.mockResolvedValueOnce({ items: [mine()], nextCursor: null }).mockResolvedValueOnce(mine({ status: "ANSWERED" }));
    render(<MyPrayers />);
    fireEvent.click(await screen.findByRole("button", { name: "Marquer comme exaucée" }));
    const dialog = screen.getByRole("dialog");
    // Champ vide : « Envoyer mon témoignage » refuse au lieu de marquer en silence
    fireEvent.click(within(dialog).getByRole("button", { name: "Envoyer mon témoignage" }));
    expect(within(dialog).getByRole("alert").textContent).toMatch(/au moins 10 caractères/);
    expect(api).toHaveBeenCalledTimes(1);
    fireEvent.click(within(dialog).getByRole("button", { name: "Marquer exaucée sans témoignage" }));
    await screen.findByText("Exaucée");
    expect(api).toHaveBeenLastCalledWith("me/prayer-requests/r1/answered", expect.objectContaining({ method: "POST", body: {} }));
  });

  it("supprime vraiment après confirmation", async () => {
    api.mockResolvedValueOnce({ items: [mine()], nextCursor: null }).mockResolvedValueOnce({ deleted: true });
    render(<MyPrayers />);
    fireEvent.click(await screen.findByRole("button", { name: "Supprimer" }));
    expect(api).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByRole("button", { name: "Oui, supprimer" }));
    await waitFor(() => expect(screen.queryByText("Priez pour ma mère")).toBeNull());
    expect(api).toHaveBeenLastCalledWith("me/prayer-requests/r1", expect.objectContaining({ method: "DELETE" }));
  });

  it("invité : invitation à se connecter", () => {
    session.status = "guest";
    render(<MyPrayers />);
    expect(screen.getByText("Connectez-vous pour retrouver vos demandes")).toBeTruthy();
  });
});
