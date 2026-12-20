// @vitest-environment jsdom
/** Intercesseurs : destinataire et consentement, « Ils prient pour vous », candidature, engagements. L'API est simulée. */
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@/lib/errors";
import type { Commitment, IntercessorProfile, Subject } from "@/lib/intercession";
import type { MyPrayer } from "@/lib/prayer";
import { setTestLocale } from "@/test/intl";
import { IntercessionSpace } from "./intercession/IntercessionSpace";
import { MyPrayers } from "./prayer/MyPrayers";
import { PrayerForm } from "./prayer/PrayerForm";
import { PrayerWallBoard } from "./prayer/PrayerWall";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }), usePathname: () => "/intercession" }));
vi.mock("next/link", () => ({
  default: ({ href, children, ...rest }: { href: string; children: React.ReactNode; prefetch?: boolean }) => (
    <a href={href} {...{ ...rest, prefetch: undefined }}>
      {children}
    </a>
  ),
}));

const session = { status: "authenticated" as "authenticated" | "guest", me: null };
const hookResult = (data: unknown) => ({ data, error: null, loading: false, reload: vi.fn(), setData: vi.fn() });
vi.mock("@/lib/client/hooks", async (orig) => ({
  ...(await orig<typeof import("@/lib/client/hooks")>()),
  useSession: () => session,
  useApi: (path: string | null) => {
    if (path === "me/prayer-requests/churches") return hookResult({ items: [{ id: "o1", name: "Église Source de Vie", slug: "esv" }] });
    if (path === "catalog/needs") return hookResult({ items: [{ slug: "deuil", label: "Je traverse un deuil", shortLabel: "Deuil" }] });
    return hookResult(null);
  },
}));

const api = vi.fn();
vi.mock("@/lib/client/session", async (orig) => ({ ...(await orig<typeof import("@/lib/client/session")>()), api: (...args: unknown[]) => api(...args) }));
const toast = vi.fn();
vi.mock("@/lib/client/toast", async (orig) => ({ ...(await orig<typeof import("@/lib/client/toast")>()), toast: (...args: unknown[]) => toast(...args) }));

beforeEach(() => {
  session.status = "authenticated";
  api.mockReset();
  toast.mockReset();
  setTestLocale("fr");
});
afterEach(cleanup);

const sent = (path: string, method: string) => api.mock.calls.find((c) => c[0] === path && (c[1] as { method?: string })?.method === method)?.[1] as { body: Record<string, unknown> } | undefined;
const created = (patch = {}) => ({ id: "r1", status: "RECEIVED", createdAt: "2026-12-15T10:00:00Z", wallPost: null, distress: false, helpLines: [], toIntercessors: true, ...patch });
const fillText = (text: string) => fireEvent.change(screen.getByLabelText("Votre demande"), { target: { value: text } });
const submit = () => fireEvent.click(screen.getByRole("button", { name: "Envoyer ma demande" }));
const CONSENT = /J’accepte que des intercesseurs validés par Eclesify lisent le texte complet de ma demande/;

describe("formulaire : destinataire et consentement", () => {
  it("« Mon église » par défaut : pas de case de consentement", () => {
    render(<PrayerForm />);
    expect((screen.getByRole("radio", { name: /^Mon église/ }) as HTMLInputElement).checked).toBe(true);
    expect(screen.queryByLabelText(CONSENT)).toBeNull();
  });

  it("intercesseurs : le consentement est obligatoire avant tout envoi", async () => {
    api.mockResolvedValue(created());
    render(<PrayerForm />);
    fireEvent.click(screen.getByRole("radio", { name: /^Les intercesseurs/ }));
    expect(screen.getByText(/Mon numéro n’est jamais partagé ; si je reste anonyme, mon nom n’apparaît pas\./)).toBeTruthy();
    fillText("Priez pour mon travail");
    submit();
    expect(screen.getByRole("alert").textContent).toMatch(/consentement/);
    expect(api).not.toHaveBeenCalled();
    fireEvent.click(screen.getByLabelText(CONSENT));
    submit();
    await screen.findByText("Votre demande a été envoyée");
    expect(sent("me/prayer-requests", "POST")?.body).toMatchObject({ toIntercessors: true, intercessorConsent: true, organizationId: "o1" });
  });

  it("intercesseurs seuls sans église : mur et « être contacté » désactivés, aucune église envoyée", async () => {
    api.mockResolvedValue(created());
    render(<PrayerForm />);
    fireEvent.click(screen.getByRole("radio", { name: /^Les intercesseurs/ }));
    fireEvent.change(screen.getByLabelText("Église (facultative)"), { target: { value: "-" } });
    expect((screen.getByLabelText(/Recontactez-moi/) as HTMLInputElement).disabled).toBe(true);
    const wall = screen.getByLabelText(/Partager aussi sur le mur de prière/) as HTMLInputElement;
    expect(wall.disabled).toBe(false);
    fireEvent.click(wall);
    expect(screen.getByText(/Seul ce résumé est publié sur le mur, tout de suite\. Le texte complet reste réservé aux intercesseurs\./)).toBeTruthy();
    fillText("Une demande pour les intercesseurs");
    fireEvent.click(screen.getByLabelText(CONSENT));
    submit();
    await screen.findByText(/transmise aux intercesseurs/);
    const body = sent("me/prayer-requests", "POST")!.body;
    expect(body).not.toHaveProperty("organizationId");
    expect(body).toMatchObject({ toIntercessors: true, contactMe: false, shareOnWall: true, wallText: "Une demande pour les intercesseurs" });
  });

  it("« Les deux » : église obligatoire, église + intercesseurs envoyés", async () => {
    api.mockResolvedValue(created());
    render(<PrayerForm />);
    fireEvent.click(screen.getByRole("radio", { name: /^Les deux/ }));
    fillText("Pour toute ma famille");
    fireEvent.click(screen.getByLabelText(CONSENT));
    submit();
    await screen.findByText(/Église Source de Vie l’a reçue et elle a été transmise aux intercesseurs/);
    expect(sent("me/prayer-requests", "POST")?.body).toMatchObject({ organizationId: "o1", toIntercessors: true, intercessorConsent: true });
  });

  it("montre l'erreur lisible de l'API", async () => {
    api.mockRejectedValue(new ApiError(400, { message: "Choisissez au moins une église ou les intercesseurs." }));
    render(<PrayerForm />);
    fillText("Une demande");
    submit();
    expect((await screen.findByRole("alert")).textContent).toBe("Choisissez au moins une église ou les intercesseurs.");
  });
});

const mine = (patch: Partial<MyPrayer> = {}): MyPrayer => ({
  id: "r1",
  organization: { id: "o1", name: "Église Source de Vie", slug: "esv" },
  toIntercessors: true,
  intercessors: [
    {
      id: "i1",
      displayName: "Awa Koné",
      photoUrl: null,
      organizationName: "Église Source de Vie",
      timezone: "Africa/Abidjan",
      mode: "DAILY",
      days: 7,
      times: ["05:00", "21:00"],
      note: "Je prie avec vous",
      status: "ACTIVE",
      inactive: false,
      checkIns: 2,
      lastCheckInAt: "2026-12-16T05:00:00Z",
      createdAt: "2026-12-15T10:00:00Z",
    },
    {
      id: "i2",
      displayName: "Paul Yao",
      photoUrl: null,
      organizationName: null,
      timezone: "Africa/Abidjan",
      mode: "ONCE",
      days: 1,
      times: ["20:00"],
      note: null,
      status: "ACTIVE",
      inactive: true,
      checkIns: 0,
      lastCheckInAt: null,
      createdAt: "2026-12-15T11:00:00Z",
    },
  ],
  need: null,
  text: "Priez pour ma mère",
  visibility: "PASTOR_ONLY",
  anonymous: false,
  contactMe: false,
  contactChannel: null,
  status: "RECEIVED",
  prayedCount: 0,
  lastPrayedAt: null,
  answeredAt: null,
  closedAt: null,
  createdAt: "2026-12-10T10:00:00Z",
  wallPost: null,
  ...patch,
});

describe("« Ils prient pour vous »", () => {
  it("affiche le destinataire, les intercesseurs, les créneaux, le mot et les pointages", async () => {
    api.mockResolvedValue({ items: [mine()], nextCursor: null });
    render(<MyPrayers />);
    expect(await screen.findByText("Adressée à : Église Source de Vie et les intercesseurs")).toBeTruthy();
    const section = screen.getByRole("region", { name: "Ils prient pour vous" });
    expect(within(section).getByText("Awa Koné")).toBeTruthy();
    expect(within(section).getByText("AK")).toBeTruthy();
    expect(within(section).getByText(/^Chaque jour pendant 7 jours à 05:00 et 21:00( \(heure d’Abidjan\))?$/)).toBeTruthy();
    expect(within(section).getByText(/^Une fois, à 20:00( \(heure d’Abidjan\))?$/)).toBeTruthy();
    expect(within(section).getByText("Son mot : « Je prie avec vous »")).toBeTruthy();
    expect(within(section).getByText(/2 prières pointées/)).toBeTruthy();
    expect(within(section).getAllByText("Prie en ce moment")).toHaveLength(2);
  });

  it("un intercesseur inactif est grisé", async () => {
    api.mockResolvedValue({ items: [mine()], nextCursor: null });
    render(<MyPrayers />);
    await screen.findByText("Paul Yao");
    expect(screen.getByText("Ce profil n’est plus actif.").closest("li")?.hasAttribute("data-inactive")).toBe(true);
    expect(screen.getByText("Awa Koné").closest("li")?.hasAttribute("data-inactive")).toBe(false);
  });

  it("demande aux intercesseurs seuls : pas d'église affichée, message si personne", async () => {
    api.mockResolvedValue({ items: [mine({ organization: null, intercessors: [] })], nextCursor: null });
    render(<MyPrayers />);
    expect(await screen.findByText("Adressée à : les intercesseurs")).toBeTruthy();
    expect(screen.getByText(/Aucun intercesseur ne s’est encore engagé/)).toBeTruthy();
  });

  it("signaler un intercesseur avec un motif", async () => {
    api.mockResolvedValueOnce({ items: [mine()], nextCursor: null }).mockResolvedValueOnce({ reported: true });
    render(<MyPrayers />);
    fireEvent.click(await screen.findByRole("button", { name: /Signaler Awa Koné/ }));
    fireEvent.click(screen.getByRole("button", { name: "Envoyer le signalement" }));
    expect(screen.getByRole("alert").textContent).toMatch(/3 à 500 caractères/);
    fireEvent.change(screen.getByLabelText("Motif du signalement"), { target: { value: "Propos déplacés" } });
    fireEvent.click(screen.getByRole("button", { name: "Envoyer le signalement" }));
    await waitFor(() => expect(sent("intercessors/i1/report", "POST")?.body).toEqual({ reason: "Propos déplacés" }));
    expect(toast).toHaveBeenCalledWith("Merci, votre signalement a bien été reçu.");
  });
});

const profile = (patch: Partial<IntercessorProfile> = {}): IntercessorProfile => ({
  id: "p1",
  displayName: "Awa Koné",
  bio: "Je prie",
  photoUrl: null,
  organization: null,
  country: { iso2: "CI", name: "Côte d’Ivoire" },
  timezone: "Africa/Abidjan",
  status: "VERIFIED",
  verificationNote: null,
  verifiedAt: "2026-12-01T10:00:00Z",
  suspendedAt: null,
  profileUpdatedAt: null,
  createdAt: "2026-11-30T10:00:00Z",
  stats: { activeCommitments: 1, completedCommitments: 0, checkIns: 3 },
  ...patch,
});
const subject = (patch: Partial<Subject> = {}): Subject => ({
  id: "s1",
  text: "Je cherche du travail depuis un an",
  need: { slug: "travail", label: "Travail" },
  anonymous: false,
  displayName: "Marie",
  status: "RECEIVED",
  committedCount: 1,
  maxIntercessors: 3,
  full: false,
  createdAt: "2026-12-15T10:00:00Z",
  ...patch,
});
const commitment = (patch: Partial<Commitment> = {}): Commitment => ({
  id: "c1",
  mode: "DAILY",
  days: 7,
  times: ["05:00", "21:00"],
  note: null,
  startsAt: "2026-12-15T00:00:00Z",
  endsAt: "2026-12-22T00:00:00Z",
  status: "ACTIVE",
  endedAt: null,
  checkInsCount: 1,
  lastCheckInAt: null,
  checkedInToday: false,
  createdAt: "2026-12-15T10:00:00Z",
  request: { ...subject(), answered: false },
  ...patch,
});
/** Route les appels de l'espace intercesseur selon le chemin. */
const route = (routes: Record<string, unknown>) =>
  api.mockImplementation(async (path: string, init?: { method?: string }) => {
    const key = `${init?.method ?? "GET"} ${path.split("?")[0]}`;
    const r = routes[key];
    if (r instanceof Error) throw r;
    if (r === undefined) throw new Error(`appel inattendu ${key}`);
    return typeof r === "function" ? (r as () => unknown)() : r;
  });

describe("espace intercesseur : candidature", () => {
  it("sans profil : présentation et candidature (nom, bio, photo https)", async () => {
    route({ "GET me/intercessor": new ApiError(404, { message: "Aucun profil" }), "POST me/intercessor": profile({ status: "PENDING" }) });
    render(<IntercessionSpace />);
    expect(await screen.findByText("Devenir intercesseur")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Envoyer ma candidature" }));
    expect(screen.getByRole("alert").textContent).toMatch(/nom affiché/);
    fireEvent.change(screen.getByLabelText("Nom affiché"), { target: { value: "Awa Koné" } });
    fireEvent.change(screen.getByLabelText("Lien de votre photo (facultatif)"), { target: { value: "http://x.org/a.jpg" } });
    fireEvent.click(screen.getByRole("button", { name: "Envoyer ma candidature" }));
    expect(screen.getByRole("alert").textContent).toMatch(/https/);
    fireEvent.change(screen.getByLabelText("Lien de votre photo (facultatif)"), { target: { value: "" } });
    fireEvent.change(screen.getByLabelText("Présentation"), { target: { value: "Je prie chaque jour" } });
    fireEvent.change(screen.getByLabelText("Église (facultative)"), { target: { value: "o1" } });
    fireEvent.click(screen.getByRole("button", { name: "Envoyer ma candidature" }));
    expect(await screen.findByText("Candidature en cours de validation")).toBeTruthy();
    expect(sent("me/intercessor", "POST")?.body).toEqual({ displayName: "Awa Koné", bio: "Je prie chaque jour", organizationId: "o1" });
  });

  it("profil refusé : motif affiché, modification puis renvoi en validation", async () => {
    route({ "GET me/intercessor": profile({ status: "REJECTED", verificationNote: "Présentation trop courte" }), "PATCH me/intercessor": profile({ status: "PENDING" }) });
    render(<IntercessionSpace />);
    expect(await screen.findByText("Candidature non retenue")).toBeTruthy();
    expect(screen.getByText("Motif : Présentation trop courte")).toBeTruthy();
    expect(screen.queryByRole("tablist")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Modifier mon profil" }));
    fireEvent.change(screen.getByLabelText("Présentation"), { target: { value: "Une présentation plus complète" } });
    fireEvent.click(screen.getByRole("button", { name: "Enregistrer" }));
    expect(await screen.findByText("Candidature en cours de validation")).toBeTruthy();
    expect(sent("me/intercessor", "PATCH")?.body).toEqual({ bio: "Une présentation plus complète", photoUrl: null });
  });
});

describe("espace intercesseur : sujets et engagements", () => {
  it("liste les sujets (texte complet, intercesseurs / max, complet) et pagine", async () => {
    route({
      "GET me/intercessor": profile(),
      "GET intercession/requests": () => (api.mock.calls.some((c) => String(c[0]).includes("cursor=c1")) ? { items: [subject({ id: "s3", text: "Pour ma santé" })], nextCursor: null } : { items: [subject(), subject({ id: "s2", text: "Pour mes enfants", full: true, committedCount: 3 })], nextCursor: "c1" }),
    });
    render(<IntercessionSpace />);
    expect(await screen.findByText("Je cherche du travail depuis un an")).toBeTruthy();
    expect(screen.getByText("1 / 3 intercesseurs")).toBeTruthy();
    expect(screen.getByText("Complet")).toBeTruthy();
    const buttons = screen.getAllByRole("button", { name: "Je vais prier" }) as HTMLButtonElement[];
    expect(buttons[0].disabled).toBe(false);
    expect(buttons[1].disabled).toBe(true);
    fireEvent.change(screen.getByLabelText("Besoin"), { target: { value: "deuil" } });
    await waitFor(() => expect(api.mock.calls.some((c) => String(c[0]).includes("need=deuil"))).toBe(true));
  });

  it("« Je vais prier » : Chaque jour, 7 jours, deux heures et un mot", async () => {
    route({
      "GET me/intercessor": profile(),
      "GET intercession/requests": { items: [subject()], nextCursor: null },
      "POST intercession/requests/s1/commit": commitment(),
      "GET intercession/commitments": { items: [commitment()] },
    });
    render(<IntercessionSpace />);
    fireEvent.click(await screen.findByRole("button", { name: "Je vais prier" }));
    const dialog = screen.getByRole("dialog");
    expect(within(dialog).getByText(/Heures en heure d’Abidjan/)).toBeTruthy();
    fireEvent.click(within(dialog).getByRole("radio", { name: "Chaque jour" }));
    fireEvent.change(within(dialog).getByLabelText(/Nombre de jours/), { target: { value: "7" } });
    fireEvent.change(within(dialog).getByLabelText("Heure 1"), { target: { value: "21:00" } });
    fireEvent.click(within(dialog).getByRole("button", { name: "Ajouter une heure" }));
    fireEvent.change(within(dialog).getByLabelText("Heure 2"), { target: { value: "05:00" } });
    fireEvent.change(within(dialog).getByLabelText(/Un mot pour le fidèle/), { target: { value: "Courage" } });
    fireEvent.click(within(dialog).getByRole("button", { name: "Je m’engage à prier" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(sent("intercession/requests/s1/commit", "POST")?.body).toEqual({ mode: "DAILY", days: 7, times: ["05:00", "21:00"], note: "Courage" });
    expect(screen.queryByText("Je cherche du travail depuis un an")).toBeNull();
  });

  it("refuse 0 jour ou un doublon d'heure sans appeler l'API, et montre l'erreur 409 lisible", async () => {
    route({
      "GET me/intercessor": profile(),
      "GET intercession/requests": { items: [subject()], nextCursor: null },
      "POST intercession/requests/s1/commit": new ApiError(409, { message: "Ce sujet a déjà tous ses intercesseurs." }),
    });
    render(<IntercessionSpace />);
    fireEvent.click(await screen.findByRole("button", { name: "Je vais prier" }));
    const dialog = screen.getByRole("dialog");
    fireEvent.click(within(dialog).getByRole("radio", { name: "Chaque jour" }));
    fireEvent.change(within(dialog).getByLabelText(/Nombre de jours/), { target: { value: "0" } });
    fireEvent.click(within(dialog).getByRole("button", { name: "Je m’engage à prier" }));
    expect(within(dialog).getByRole("alert").textContent).toMatch(/entre 1 et 40/);
    fireEvent.change(within(dialog).getByLabelText(/Nombre de jours/), { target: { value: "3" } });
    fireEvent.click(within(dialog).getByRole("button", { name: "Je m’engage à prier" }));
    await waitFor(() => expect(within(dialog).getByRole("alert").textContent).toBe("Ce sujet a déjà tous ses intercesseurs."));
  });

  it("« Mes engagements » : créneaux lisibles, sujet exaucé, pointage puis bouton désactivé", async () => {
    route({
      "GET me/intercessor": profile(),
      "GET intercession/requests": { items: [], nextCursor: null },
      "GET intercession/commitments": {
        items: [
          commitment(),
          commitment({ id: "c2", mode: "ONCE", times: ["20:00"], status: "COMPLETED", request: { ...subject({ id: "s9", text: "Guérison de ma sœur" }), answered: true } }),
        ],
      },
      "POST intercession/commitments/c1/check-in": () => commitment({ checkedInToday: true, checkInsCount: 2 }),
    });
    render(<IntercessionSpace />);
    fireEvent.click(await screen.findByRole("tab", { name: "Mes engagements" }));
    expect(await screen.findByText("Chaque jour pendant 7 jours à 05:00 et 21:00 (heure d’Abidjan)")).toBeTruthy();
    expect(screen.getByText("Une fois, à 20:00 (heure d’Abidjan)")).toBeTruthy();
    expect(screen.getByText("Ce sujet a été exaucé. Rendons grâce !")).toBeTruthy();
    const active = screen.getByRole("region", { name: "En cours" });
    const ended = screen.getByRole("region", { name: "Terminés" });
    expect(within(active).getByText("Je cherche du travail depuis un an")).toBeTruthy();
    expect(within(ended).getByText("Guérison de ma sœur")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "J’ai prié aujourd’hui" }));
    const done = (await screen.findByRole("button", { name: "Déjà pointé aujourd’hui" })) as HTMLButtonElement;
    expect(done.disabled).toBe(true);
    expect(screen.getByText("2 prières pointées")).toBeTruthy();
  });

  it("modifier un engagement puis se retirer après confirmation", async () => {
    route({
      "GET me/intercessor": profile(),
      "GET intercession/requests": { items: [], nextCursor: null },
      "GET intercession/commitments": { items: [commitment()] },
      "PATCH intercession/commitments/c1": commitment({ mode: "ONCE", times: ["20:00"] }),
      "DELETE intercession/commitments/c1": { withdrawn: true },
    });
    render(<IntercessionSpace />);
    fireEvent.click(await screen.findByRole("tab", { name: "Mes engagements" }));
    fireEvent.click(await screen.findByRole("button", { name: "Modifier" }));
    const dialog = screen.getByRole("dialog");
    fireEvent.click(within(dialog).getByRole("radio", { name: "Une fois" }));
    fireEvent.click(within(dialog).getByRole("button", { name: "Retirer l’heure 2" }));
    fireEvent.click(within(dialog).getByRole("button", { name: "Enregistrer" }));
    await screen.findByText("Une fois, à 20:00 (heure d’Abidjan)");
    expect(sent("intercession/commitments/c1", "PATCH")?.body).toMatchObject({ mode: "ONCE", times: ["05:00"], note: null });
    fireEvent.click(screen.getByRole("button", { name: "Me retirer" }));
    expect(api.mock.calls.some((c) => (c[1] as { method?: string })?.method === "DELETE")).toBe(false);
    fireEvent.click(screen.getByRole("button", { name: "Oui, me retirer" }));
    await waitFor(() => expect(screen.queryByText("Je cherche du travail depuis un an")).toBeNull());
  });

  it("existe aussi en anglais", async () => {
    setTestLocale("en");
    route({ "GET me/intercessor": profile(), "GET intercession/requests": { items: [], nextCursor: null } });
    render(<IntercessionSpace />);
    expect(await screen.findByRole("tab", { name: "Subjects to pray for" })).toBeTruthy();
    expect(screen.getByRole("tab", { name: "My commitments" })).toBeTruthy();
  });
});

describe("v2 : sanction, assiduité, pointage par créneau", () => {
  it("formulaire : encadré de confidentialité adapté au destinataire", () => {
    render(<PrayerForm />);
    fireEvent.click(screen.getByRole("radio", { name: /^Les deux/ }));
    expect(screen.getByText(/est lue par le pasteur et les administrateurs de l’église et par des intercesseurs validés par Eclesify, avec votre accord/)).toBeTruthy();
    fireEvent.click(screen.getByRole("radio", { name: /^Les intercesseurs/ }));
    expect(screen.getByText(/lue uniquement par des intercesseurs validés par Eclesify/)).toBeTruthy();
    expect(screen.getByText(/Des intercesseurs validés prieront pour vous/)).toBeTruthy();
  });

  it("« Rester anonyme » : l'aide nomme les bons destinataires", () => {
    render(<PrayerForm />);
    expect(screen.getByText(/L’église verra « Un fidèle »/)).toBeTruthy();
    fireEvent.click(screen.getByRole("radio", { name: /^Les deux/ }));
    expect(screen.getByText(/L’église et les intercesseurs verront « Un fidèle », sans votre nom, votre numéro ni votre photo\./)).toBeTruthy();
    fireEvent.click(screen.getByRole("radio", { name: /^Les intercesseurs/ }));
    expect(screen.getByText("Les intercesseurs verront « Un fidèle », sans votre nom, votre numéro ni votre photo.")).toBeTruthy();
    expect(screen.queryByText(/L’église verra/)).toBeNull();
  });

  it("403 PRAYER_BLOCKED : message avec la date et envoi désactivé", async () => {
    api.mockRejectedValue(new ApiError(403, { message: "Vous pourrez envoyer une nouvelle demande le 12/01/2099.", errorCode: "PRAYER_BLOCKED", blockedUntil: "2099-01-12T00:00:00Z" }));
    render(<PrayerForm />);
    fillText("Une demande");
    submit();
    expect((await screen.findByRole("alert")).textContent).toMatch(/Vous pourrez envoyer une nouvelle demande le 12 janvier 2099/);
    expect((screen.getByRole("button", { name: "Envoyer ma demande" }) as HTMLButtonElement).disabled).toBe(true);
  });

  it("mes demandes : X/max intercesseurs et assiduité, détail jour par jour chargé à la demande", async () => {
    const att = { plannedSlots: 12, dueSlots: 12, prayedSlots: 9, missedSlots: 3, rate: 75 };
    const r = mine({ committedCount: 1, maxIntercessors: 3 });
    r.intercessors = [{ ...r.intercessors[0], attendance: att }];
    const detail = { ...r, intercessors: [{ ...r.intercessors[0], attendance: { ...att, days: [{ date: "2027-01-10", slots: [{ time: "07:30", state: "PRAYED" }, { time: "20:00", state: "MISSED" }, { time: "22:00", state: "UPCOMING" }] }] } }] };
    api.mockResolvedValueOnce({ items: [r], nextCursor: null, blockedUntil: null }).mockResolvedValueOnce(detail);
    render(<MyPrayers />);
    expect(await screen.findByText("1/3 intercesseurs")).toBeTruthy();
    expect(screen.getByText("9 prières sur 12 prévues (75 %) · 3 manquées")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Voir le détail jour par jour" }));
    expect(await screen.findByText(/✓ 07:30 · prié/)).toBeTruthy();
    expect(screen.getByText(/20:00 · manqué/)).toBeTruthy();
    expect(screen.getByText(/22:00 · à venir/)).toBeTruthy();
    expect(api).toHaveBeenLastCalledWith("me/prayer-requests/r1", expect.anything());
  });

  it("intercesseur terminé : motif de fin affiché", async () => {
    const r = mine();
    r.intercessors = [{ ...r.intercessors[0], status: "COMPLETED", endReason: "ANSWERED" }];
    api.mockResolvedValue({ items: [r], nextCursor: null });
    render(<MyPrayers />);
    expect(await screen.findByText("Sujet exaucé")).toBeTruthy();
  });

  it("suppression avec intercesseurs engagés : avertissement de l'API puis « Supprimer quand même »", async () => {
    api
      .mockResolvedValueOnce({ items: [mine()], nextCursor: null })
      .mockRejectedValueOnce(new ApiError(409, { message: "Des intercesseurs prient pour ce sujet. Vous ne pourrez plus envoyer de demande pendant 5 jours.", errorCode: "INTERCESSORS_ACTIVE" }))
      .mockResolvedValueOnce({ deleted: true, blockedUntil: "2099-01-12T00:00:00Z" });
    render(<MyPrayers />);
    fireEvent.click(await screen.findByRole("button", { name: "Supprimer" }));
    fireEvent.click(screen.getByRole("button", { name: "Oui, supprimer" }));
    expect(await screen.findByText(/Des intercesseurs prient pour ce sujet/)).toBeTruthy();
    expect(api.mock.calls[1][0]).toBe("me/prayer-requests/r1");
    fireEvent.click(screen.getByRole("button", { name: "Supprimer quand même" }));
    await waitFor(() => expect(screen.queryByText("Priez pour ma mère")).toBeNull());
    expect(api.mock.calls[2][0]).toBe("me/prayer-requests/r1?confirm=true");
    expect(toast).toHaveBeenCalledWith(expect.stringContaining("12 janvier 2099"));
  });

  it("espace intercesseur : un bouton « J’ai prié » par créneau, taux d'assiduité, sujet retiré", async () => {
    const slotsC = commitment({
      todaySlots: [{ time: "05:00", state: "PRAYED", open: false }, { time: "12:00", state: "UPCOMING", open: false }, { time: "21:00", state: "UPCOMING", open: true }],
      attendance: { plannedSlots: 14, dueSlots: 4, prayedSlots: 3, missedSlots: 1, rate: 75 },
    });
    const removed = commitment({ id: "c2", status: "COMPLETED", endReason: "REQUEST_DELETED", request: null, requestRemoved: true });
    route({
      "GET me/intercessor": profile({ stats: { activeCommitments: 1, completedCommitments: 1, checkIns: 3, attendanceRate: 80 } }),
      "GET intercession/requests": { items: [], nextCursor: null },
      "GET intercession/commitments": { items: [slotsC, removed] },
      "POST intercession/commitments/c1/check-in": () => ({ ...slotsC, todaySlots: [{ time: "05:00", state: "PRAYED", open: false }, { time: "21:00", state: "PRAYED", open: false }] }),
    });
    render(<IntercessionSpace />);
    expect(await screen.findByText(/Assiduité : 80 %/)).toBeTruthy();
    fireEvent.click(screen.getByRole("tab", { name: "Mes engagements" }));
    expect(await screen.findByText("3 sur 14 prévues (75 %) · 1 manquée")).toBeTruthy();
    expect(screen.getAllByText("Sujet retiré par le fidèle").length).toBeGreaterThan(0);
    expect(screen.getByText(/05:00 : prié/)).toBeTruthy();
    expect(screen.getByText(/12:00 : à venir \(ouvre 30 min avant\)/)).toBeTruthy();
    expect(screen.queryByRole("button", { name: "J’ai prié à 12:00" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "J’ai prié à 21:00" }));
    await screen.findByText(/21:00 : prié/);
    expect(sent("intercession/commitments/c1/check-in", "POST")?.body).toEqual({ time: "21:00" });
  });
});

const TESTIMONY = {
  id: "t1", text: "Dieu a guéri ma mère", anonymous: false, thanksNote: "Merci à tous", publicConsent: true, status: "PENDING" as const,
  rejectionReason: null, hidden: false, createdAt: "2026-12-20T10:00:00Z", updatedAt: "2026-12-20T10:00:00Z",
};

describe("étape 2 : témoignage d'exaucement", () => {
  it("« Marquer comme exaucée » propose un témoignage facultatif avec consentement de publication", async () => {
    api.mockResolvedValueOnce({ items: [mine()], nextCursor: null }).mockResolvedValueOnce(mine({ status: "ANSWERED", testimony: TESTIMONY }));
    render(<MyPrayers />);
    fireEvent.click(await screen.findByRole("button", { name: "Marquer comme exaucée" }));
    const dialog = screen.getByRole("dialog");
    fireEvent.change(within(dialog).getByLabelText("Votre témoignage"), { target: { value: "court" } });
    fireEvent.click(within(dialog).getByRole("button", { name: "Envoyer mon témoignage" }));
    expect(within(dialog).getByRole("alert").textContent).toMatch(/au moins 10 caractères/);
    fireEvent.change(within(dialog).getByLabelText("Votre témoignage"), { target: { value: "Dieu a guéri ma mère" } });
    fireEvent.change(within(dialog).getByLabelText(/Un mot de remerciement/), { target: { value: "Merci à tous" } });
    fireEvent.change(within(dialog).getByLabelText("Votre ville (facultatif)"), { target: { value: "Bouaké" } });
    // Case de publication cochée par défaut
    expect((within(dialog).getByLabelText(/J’accepte que mon témoignage soit publié/) as HTMLInputElement).checked).toBe(true);
    fireEvent.click(within(dialog).getByRole("button", { name: "Envoyer mon témoignage" }));
    await screen.findByText("En attente de validation");
    expect(sent("me/prayer-requests/r1/answered", "POST")?.body).toEqual({ testimony: { text: "Dieu a guéri ma mère", anonymous: false, thanksNote: "Merci à tous", city: "Bouaké", publicConsent: true, format: "TEXT" } });
  });

  it("demande exaucée sans témoignage : « Écrire mon témoignage » ; avec témoignage refusé : motif, modifier, supprimer", async () => {
    api.mockResolvedValueOnce({ items: [mine({ status: "ANSWERED" })], nextCursor: null }).mockResolvedValueOnce(TESTIMONY);
    render(<MyPrayers />);
    fireEvent.click(await screen.findByRole("button", { name: "Écrire mon témoignage" }));
    const dialog = screen.getByRole("dialog");
    fireEvent.change(within(dialog).getByLabelText("Votre témoignage"), { target: { value: "Dieu a guéri ma mère" } });
    fireEvent.click(within(dialog).getByRole("button", { name: "Enregistrer" }));
    await screen.findByText("Dieu a guéri ma mère");
    expect(api).toHaveBeenLastCalledWith("me/prayer-requests/r1/testimony", expect.objectContaining({ method: "POST" }));
  });

  it("témoignage refusé : motif affiché, modification (PATCH) et suppression", async () => {
    const refused = { ...TESTIMONY, status: "REJECTED" as const, rejectionReason: "Trop vague" };
    api.mockResolvedValueOnce({ items: [mine({ status: "ANSWERED", testimony: refused })], nextCursor: null }).mockResolvedValueOnce({ ...TESTIMONY, text: "Texte corrigé et plus précis" }).mockResolvedValueOnce({ deleted: true });
    render(<MyPrayers />);
    expect(await screen.findByText(/Refusé · Motif : Trop vague/)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Modifier" }));
    fireEvent.change(screen.getByLabelText("Votre témoignage"), { target: { value: "Texte corrigé et plus précis" } });
    fireEvent.click(screen.getByRole("button", { name: "Enregistrer" }));
    await screen.findByText("Texte corrigé et plus précis");
    expect(api.mock.calls[1][1]).toMatchObject({ method: "PATCH" });
    fireEvent.click(within(screen.getByRole("region", { name: "Mon témoignage" })).getByRole("button", { name: "Supprimer" }));
    fireEvent.click(screen.getByRole("button", { name: "Oui, supprimer" }));
    await waitFor(() => expect(screen.queryByText("Texte corrigé et plus précis")).toBeNull());
    expect(api).toHaveBeenLastCalledWith("me/prayer-requests/r1/testimony", expect.objectContaining({ method: "DELETE" }));
  });

  it("« Ils prient pour vous » : le nom mène à la page publique", async () => {
    api.mockResolvedValue({ items: [mine()], nextCursor: null });
    render(<MyPrayers />);
    const link = await screen.findByRole("link", { name: "Voir la page de Awa Koné" });
    expect(link.getAttribute("href")).toBe("/intercesseurs/i1");
  });

  it("espace intercesseur : témoignage et mot de remerciement sur un engagement exaucé, lien vers la page publique", async () => {
    const answered = commitment({ status: "COMPLETED", request: { ...subject(), answered: true, testimony: { text: "Dieu a guéri ma mère", anonymous: false, displayName: "Marie", thanksNote: "Merci pour vos prières", createdAt: "2026-12-20T10:00:00Z" } } });
    route({ "GET me/intercessor": profile(), "GET intercession/requests": { items: [], nextCursor: null }, "GET intercession/commitments": { items: [answered] } });
    render(<IntercessionSpace />);
    expect((await screen.findByRole("link", { name: "Voir ma page publique" })).getAttribute("href")).toBe("/intercesseurs/p1");
    fireEvent.click(screen.getByRole("tab", { name: "Mes engagements" }));
    expect(await screen.findByText("Témoignage du fidèle")).toBeTruthy();
    expect(screen.getByText("Dieu a guéri ma mère")).toBeTruthy();
    expect(screen.getByText("Merci pour vos prières")).toBeTruthy();
  });
});

describe("programme, historique et notifications", () => {
  const at = (days: number, h: number) => {
    const d = new Date();
    d.setDate(d.getDate() + days);
    d.setHours(h, 0, 0, 0);
    return d.toISOString();
  };
  const localTz = Intl.DateTimeFormat().resolvedOptions().timeZone;

  it("programme : prochaine prière aujourd'hui / demain / à une date, en heure locale", async () => {
    const r = mine({ committedCount: 3, maxIntercessors: 3 });
    r.intercessors = [
      { ...r.intercessors[0], id: "a", displayName: "Awa", nextSlotAt: at(0, 21) },
      { ...r.intercessors[0], id: "b", displayName: "Bakary", nextSlotAt: at(1, 6) },
      { ...r.intercessors[0], id: "c", displayName: "Cyrille", nextSlotAt: at(5, 21) },
    ];
    api.mockResolvedValue({ items: [r], nextCursor: null });
    render(<MyPrayers />);
    expect(await screen.findByText("Prochaine prière : aujourd’hui à 21:00")).toBeTruthy();
    expect(screen.getByText("Prochaine prière : demain à 06:00")).toBeTruthy();
    expect(screen.getByText(/Prochaine prière : le .+ à 21:00/)).toBeTruthy();
  });

  it("programme : le fuseau n'est mentionné que s'il diffère de celui du navigateur ; pas de prochaine prière pour un intercesseur arrêté", async () => {
    const r = mine();
    r.intercessors = [
      { ...r.intercessors[0], id: "a", timezone: localTz, nextSlotAt: at(0, 21) },
      { ...r.intercessors[0], id: "b", displayName: "Paul", timezone: "Pacific/Kiritimati", status: "COMPLETED", nextSlotAt: at(1, 6) },
    ];
    api.mockResolvedValue({ items: [r], nextCursor: null });
    render(<MyPrayers />);
    await screen.findByText("Awa Koné");
    expect(screen.getAllByText(/Chaque jour pendant 7 jours à 05:00 et 21:00$/)).toHaveLength(1);
    expect(screen.getByText(/05:00 et 21:00 \(heure de Kiritimati\)/)).toBeTruthy();
    expect(screen.getAllByText(/Prochaine prière/)).toHaveLength(1);
  });

  it("historique : chargé à l'ouverture, lignes lisibles, « Voir plus » avec nextBefore", async () => {
    const who = { id: "i1", displayName: "Dje-Bi", photoUrl: null };
    api
      .mockResolvedValueOnce({ items: [mine()], nextCursor: null })
      .mockResolvedValueOnce({
        items: [
          { id: "e1", type: "PRAYED", at: "2026-12-18T21:04:00", intercessor: who, slot: { localDate: "2026-12-18", time: "21:00" }, endReason: null },
          { id: "e2", type: "COMMITTED", at: "2026-12-17T10:00:00", intercessor: who, slot: null, endReason: null },
        ],
        nextBefore: "2026-12-17T10:00:00Z",
      })
      .mockResolvedValueOnce({ items: [{ id: "e3", type: "ENDED", at: "2026-12-30T10:00:00", intercessor: who, slot: null, endReason: "ANSWERED" }], nextBefore: null });
    render(<MyPrayers />);
    fireEvent.click(await screen.findByRole("button", { name: "Historique des prières" }));
    expect(await screen.findByText(/Dje-Bi a prié · 18 .+ à 21:04 \(créneau de 21:00\)/)).toBeTruthy();
    expect(screen.getByText(/Dje-Bi a commencé à porter ce sujet/)).toBeTruthy();
    expect(api.mock.calls[1][0]).toBe("me/prayer-requests/r1/prayer-log?limit=20");
    fireEvent.click(screen.getByRole("button", { name: "Voir plus" }));
    expect(await screen.findByText(/Dje-Bi a arrêté de porter ce sujet · .+ · Sujet exaucé/)).toBeTruthy();
    expect(api.mock.calls[2][0]).toBe("me/prayer-requests/r1/prayer-log?limit=20&before=2026-12-17T10%3A00%3A00Z");
    expect(screen.queryByRole("button", { name: "Voir plus" })).toBeNull();
  });

  it("historique : état vide et erreur avec nouvel essai", async () => {
    api.mockResolvedValueOnce({ items: [mine()], nextCursor: null }).mockRejectedValueOnce(new Error("x")).mockResolvedValueOnce({ items: [], nextBefore: null });
    render(<MyPrayers />);
    fireEvent.click(await screen.findByRole("button", { name: "Historique des prières" }));
    expect(await screen.findByText(/L’historique n’a pas pu se charger/)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Réessayer" }));
    expect(await screen.findByText(/Aucune prière pour le moment/)).toBeTruthy();
  });

  it("interrupteur : mise à jour optimiste, puis retour arrière avec message si l'API échoue", async () => {
    api
      .mockResolvedValueOnce({ items: [mine({ notifyOnPrayer: true })], nextCursor: null })
      .mockResolvedValueOnce(mine({ notifyOnPrayer: false }))
      .mockRejectedValueOnce(new ApiError(500, {}));
    render(<MyPrayers />);
    const sw = (await screen.findByRole("switch", { name: /Me notifier à chaque prière/ })) as HTMLInputElement;
    expect(sw.checked).toBe(true);
    fireEvent.click(sw);
    expect(sw.checked).toBe(false);
    await waitFor(() => expect(api).toHaveBeenLastCalledWith("me/prayer-requests/r1/notifications", expect.objectContaining({ method: "PATCH", body: { notifyOnPrayer: false } })));
    await waitFor(() => expect(sw.disabled).toBe(false));
    fireEvent.click(sw);
    await waitFor(() => expect(toast).toHaveBeenCalled());
    await waitFor(() => expect(sw.checked).toBe(false)); // revenu à l'état précédent (faux)
  });

  it("interrupteur : absent pour une demande exaucée ou sans intercesseurs", async () => {
    api.mockResolvedValue({ items: [mine({ status: "ANSWERED" }), mine({ id: "r2", toIntercessors: false, intercessors: [] })], nextCursor: null });
    render(<MyPrayers />);
    await screen.findAllByText("Priez pour ma mère");
    expect(screen.queryByRole("switch")).toBeNull();
  });
});

describe("mur : demandes confiées aux intercesseurs", () => {
  const post = (patch = {}) => ({ id: "w1", text: "Priez pour mon travail", displayName: "Marie", organization: null, toIntercessors: true, intercessorsCount: 3, prayCount: 2, prayedByMe: false, mine: false, createdAt: "2026-12-14T10:00:00Z", ...patch });

  it("publication sans église : « Confiée aux intercesseurs » (lien) et nombre d'intercesseurs", async () => {
    api.mockResolvedValue({ items: [post()], nextCursor: null });
    render(<PrayerWallBoard />);
    const link = await screen.findByRole("link", { name: "Confiée aux intercesseurs" });
    expect(link.getAttribute("href")).toBe("/intercesseurs");
    expect(screen.getByText(/3 intercesseurs prient/)).toBeTruthy();
  });

  it("pluriel : 1 intercesseur prie ; 0 ou nul : rien ; post d'église envoyé aux intercesseurs aussi", async () => {
    const church = { id: "o1", name: "Église Source de Vie", slug: "esv" };
    api.mockResolvedValue({ items: [post({ intercessorsCount: 1 }), post({ id: "w2", organization: church, intercessorsCount: 2 }), post({ id: "w3", organization: church, toIntercessors: false, intercessorsCount: null })], nextCursor: null });
    render(<PrayerWallBoard />);
    await screen.findAllByText("Priez pour mon travail");
    expect(screen.getByText(/1 intercesseur prie/)).toBeTruthy();
    expect(screen.getByText(/2 intercesseurs prient/)).toBeTruthy();
    expect(screen.getAllByText(/intercesseurs? prie/)).toHaveLength(2);
    expect(screen.getAllByRole("link", { name: "Pour Église Source de Vie" })).toHaveLength(2);
  });

  it("filtre « Intercesseurs » : scope=intercessors, jamais avec organizationId", async () => {
    api.mockResolvedValue({ items: [post()], nextCursor: null });
    render(<PrayerWallBoard />);
    await screen.findByText("Priez pour mon travail");
    expect(api.mock.calls[0][0]).not.toContain("scope");
    fireEvent.click(screen.getByRole("radio", { name: "Intercesseurs" }));
    await waitFor(() => expect(api.mock.calls.some((c) => String(c[0]).includes("scope=intercessors"))).toBe(true));
    expect(api.mock.calls.every((c) => !(String(c[0]).includes("scope") && String(c[0]).includes("organizationId")))).toBe(true);
  });

  it("mes demandes : mur d'une demande sans église en attente de validation par Eclesify", async () => {
    const wallPost = { id: "w1", text: "x", anonymous: false, status: "PENDING" as const, rejectionReason: null, hidden: false, prayCount: 0 };
    api.mockResolvedValue({ items: [mine({ organization: null, wallPost })], nextCursor: null });
    render(<MyPrayers />);
    expect(await screen.findByText("Mur de prière : en attente de validation par Eclesify")).toBeTruthy();
  });
});
