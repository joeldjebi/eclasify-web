// @vitest-environment jsdom
/** Serviteurs de Dieu : annuaire (filtres), page (suivre, signaler, « C'est votre page »), demande depuis le profil. L'API est simulée. */
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { createTranslator } from "next-intl";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@/lib/errors";
import type { MyServant, ServantCard, ServantDetail, ServantType } from "@/lib/servants";
import { MESSAGES, setTestLocale } from "@/test/intl";
import { ServantActions } from "./servants/ServantActions";
import { ServantListCard } from "./servants/ServantCard";
import { ServantSpace } from "./servants/ServantSpace";

const push = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }), usePathname: () => "/serviteurs/prophete-jean-k" }));
vi.mock("next/link", () => ({
  default: ({ href, children, ...rest }: { href: string; children: React.ReactNode; prefetch?: boolean }) => (
    <a href={href} {...{ ...rest, prefetch: undefined }}>
      {children}
    </a>
  ),
}));
vi.mock("next-intl/server", () => ({
  getTranslations: async (ns: string) => createTranslator({ locale: "fr", messages: MESSAGES.fr, namespace: ns as never }),
}));
const getServantTypes = vi.fn();
const getServants = vi.fn();
vi.mock("@/lib/api-server", () => ({ getServantTypes: (...a: unknown[]) => getServantTypes(...a), getServants: (...a: unknown[]) => getServants(...a) }));

const session = { status: "authenticated" as "authenticated" | "guest", me: { firstName: "Jean", lastName: "Kouassi", avatarUrl: "https://cdn.test/moi.jpg" } as { firstName: string; lastName: string; avatarUrl: string | null } | null };
const hookResult = (data: unknown) => ({ data, error: null, loading: false, reload: vi.fn(), setData: vi.fn() });
const TYPES: ServantType[] = [
  { id: "t-pasteur", slug: "pasteur", name: "Pasteur", namePlural: "Pasteurs", iconKey: "book", count: 4 },
  { id: "t-prophete", slug: "prophete", name: "Prophète", namePlural: "Prophètes", iconKey: "flame", count: 2 },
];
vi.mock("@/lib/client/hooks", async (orig) => ({
  ...(await orig<typeof import("@/lib/client/hooks")>()),
  useSession: () => session,
  useApi: (path: string | null) => (path === "servant-types" ? hookResult(TYPES) : hookResult(null)),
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
  getServantTypes.mockReset();
  getServants.mockReset();
  setTestLocale("fr");
});
afterEach(cleanup);

const card = (patch: Partial<ServantCard> = {}): ServantCard => ({
  id: "s1", slug: "prophete-jean-k", displayName: "Prophète Jean K.", photoUrl: null, city: "Abidjan", country: { iso2: "CI", name: "Côte d’Ivoire" },
  type: { id: "t-prophete", slug: "prophete", name: "Prophète", namePlural: "Prophètes", iconKey: "flame" }, verified: true, verifiedAt: "2026-12-10T00:00:00Z", followers: 12, ...patch,
});
const detail = (patch: Partial<ServantDetail> = {}): ServantDetail => ({ ...card(), bio: "Bio", links: {}, following: false, isMine: false, ...patch });
const mine = (patch: Partial<MyServant> = {}): MyServant => ({
  id: "s1", slug: "prophete-jean-k", type: card().type, displayName: "Prophète Jean K.", bio: "Bio", photoUrl: null, city: "Abidjan", links: {}, country: { iso2: "CI", name: "Côte d’Ivoire" },
  status: "VERIFIED", verificationNote: null, suspensionReason: null, church: null, canRequestReactivation: false, reactivationRequestedAt: null, verifiedAt: "2026-12-10T00:00:00Z",
  suspendedAt: null, profileUpdatedAt: null, createdAt: "2026-12-01T00:00:00Z", identity: { status: "VERIFIED", source: "SERVANT", note: null }, stats: { followers: 12 }, ...patch,
});
const elig = (patch = {}) => ({ hasProfile: false, status: null, church: null, canApply: true, ...patch });

/** Réponses simulées par chemin ; une valeur `Error` est levée. */
const route = (table: Record<string, unknown>) =>
  api.mockImplementation(async (path: string, opts?: { method?: string }) => {
    const key = `${opts?.method ?? "GET"} ${path}`;
    if (!(key in table)) throw new ApiError(404, {});
    const v = table[key];
    if (v instanceof Error) throw v;
    return v;
  });

describe("annuaire /serviteurs", () => {
  it("filtres construits depuis les types non vides, dans l'ordre, avec adresse ?type=", async () => {
    getServantTypes.mockResolvedValue(TYPES);
    getServants.mockResolvedValue({ items: [card()], total: 1, page: 1, limit: 20 });
    const { default: Page } = await import("@/app/(app)/serviteurs/page");
    render(await Page({ searchParams: Promise.resolve({ type: "prophete" }) }));
    expect(getServantTypes).toHaveBeenCalledWith({ nonEmpty: true });
    expect(getServants).toHaveBeenCalledWith(expect.objectContaining({ type: "prophete", page: 1 }));
    const nav = screen.getByRole("navigation", { name: "Filtrer par type" });
    const links = [...nav.querySelectorAll("a")];
    expect(links.map((a) => a.textContent)).toEqual(["Tous", "Pasteurs", "Prophètes"]);
    expect(links.map((a) => a.getAttribute("href"))).toEqual(["/serviteurs", "/serviteurs?type=pasteur", "/serviteurs?type=prophete"]);
    expect(links[2].getAttribute("aria-current")).toBe("page");
    expect(screen.getByText("Prophète Jean K.")).toBeTruthy();
  });

  it("un type inconnu dans l'adresse retombe sur « Tous » ; état vide si aucun résultat", async () => {
    getServantTypes.mockResolvedValue(TYPES);
    getServants.mockResolvedValue({ items: [], total: 0, page: 1, limit: 20 });
    const { default: Page } = await import("@/app/(app)/serviteurs/page");
    render(await Page({ searchParams: Promise.resolve({ type: "inconnu", q: "zzz" }) }));
    expect(getServants).toHaveBeenCalledWith(expect.objectContaining({ type: "", q: "zzz" }));
    expect(screen.getByText("Aucun serviteur trouvé")).toBeTruthy();
  });

  it("carte : photo ou initiales, type, « Vérifié », ville et abonnés, lien vers la page", () => {
    render(<ServantListCard s={card()} />);
    expect(screen.getByRole("link").getAttribute("href")).toBe("/serviteurs/prophete-jean-k");
    expect(screen.getByText("PJ")).toBeTruthy();
    expect(screen.getByText("Prophète")).toBeTruthy();
    expect(screen.getByText("Vérifié")).toBeTruthy();
    expect(screen.getByText(/Abidjan, Côte d’Ivoire · 12 abonnés/)).toBeTruthy();
  });
});

describe("page d'un serviteur", () => {
  it("suivre : appelle l'API et met à jour le nombre d'abonnés", async () => {
    route({ "GET servants/prophete-jean-k": detail(), "POST servants/s1/follow": { following: true, followers: 13 } });
    render(<ServantActions id="s1" slug="prophete-jean-k" followers={12} />);
    fireEvent.click(await screen.findByRole("button", { name: "Suivre" }));
    await screen.findByRole("button", { name: /Abonné/ });
    expect(screen.getByText("13 abonnés")).toBeTruthy();
  });

  it("déjà abonné : le bouton indique « Abonné » et se désabonne", async () => {
    route({ "GET servants/prophete-jean-k": detail({ following: true }), "DELETE servants/s1/follow": { following: false, followers: 11 } });
    render(<ServantActions id="s1" slug="prophete-jean-k" followers={12} />);
    fireEvent.click(await screen.findByRole("button", { name: /Abonné/ }));
    await screen.findByRole("button", { name: "Suivre" });
    expect(screen.getByText("11 abonnés")).toBeTruthy();
  });

  it("invité : « Suivre » demande la connexion, sans appel à l'API", () => {
    session.status = "guest";
    render(<ServantActions id="s1" slug="prophete-jean-k" followers={12} />);
    fireEvent.click(screen.getByRole("button", { name: "Suivre" }));
    expect(push).toHaveBeenCalledWith("/connexion?next=%2Fserviteurs%2Fprophete-jean-k");
    expect(api).not.toHaveBeenCalled();
  });

  it("signaler : motif obligatoire puis envoi", async () => {
    route({ "GET servants/prophete-jean-k": detail(), "POST servants/s1/report": { reported: true } });
    render(<ServantActions id="s1" slug="prophete-jean-k" followers={12} />);
    fireEvent.click(await screen.findByRole("button", { name: "Signaler" }));
    fireEvent.click(screen.getByRole("button", { name: "Envoyer le signalement" }));
    expect(screen.getByRole("alert").textContent).toMatch(/Expliquez/);
    fireEvent.change(screen.getByLabelText("Pourquoi signalez-vous ce profil ?"), { target: { value: "Faux profil" } });
    fireEvent.click(screen.getByRole("button", { name: "Envoyer le signalement" }));
    await waitFor(() => expect(api).toHaveBeenCalledWith("servants/s1/report", { method: "POST", body: { reason: "Faux profil" }, auth: true }));
    await screen.findByText("Signalement envoyé");
  });

  it("isMine : « C'est votre page » à la place de Suivre et Signaler", async () => {
    route({ "GET servants/prophete-jean-k": detail({ isMine: true }) });
    render(<ServantActions id="s1" slug="prophete-jean-k" followers={12} />);
    const link = await screen.findByRole("link", { name: /C’est votre page/ });
    expect(link.getAttribute("href")).toBe("/profil/serviteur");
    expect(screen.queryByRole("button", { name: "Suivre" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Signaler" })).toBeNull();
  });
});

describe("demande depuis le profil", () => {
  const PRO = "https://pro.eclesify.com";

  it("invité : demande de connexion", () => {
    session.status = "guest";
    render(<ServantSpace />);
    expect(screen.getByRole("link", { name: "Se connecter" }).getAttribute("href")).toBe("/connexion?next=/profil/serviteur");
  });

  it("église : message avec le nom de l'église et lien vers pro.eclesify.com, pas de formulaire", async () => {
    route({ "GET me/servant/eligibility": elig({ church: { id: "o1", name: "Église Source de Vie" }, canApply: false }) });
    render(<ServantSpace />);
    await screen.findByText(/Vous dirigez ou prêchez dans l’église Église Source de Vie : votre ministère passe par cette église/);
    expect(screen.getByRole("link", { name: "Aller sur pro.eclesify.com" }).getAttribute("href")).toBe(PRO);
    expect(screen.queryByText("Ma demande")).toBeNull();
  });

  it("question « Oui » : renvoi vers pro.eclesify.com ; « Non » : formulaire", async () => {
    route({ "GET me/servant/eligibility": elig() });
    render(<ServantSpace />);
    await screen.findByText("Dirigez-vous une église, ou y prêchez-vous ?");
    fireEvent.click(screen.getByRole("button", { name: "Oui" }));
    expect(screen.getByRole("link", { name: "Aller sur pro.eclesify.com" }).getAttribute("href")).toBe(PRO);
    fireEvent.click(screen.getByRole("button", { name: "Revenir à la question" }));
    fireEvent.click(screen.getByRole("button", { name: "Non" }));
    expect(screen.getByLabelText("Nom public")).toBeTruthy();
  });

  it("formulaire : déclaration obligatoire, puis POST avec noChurch, puis étape identité", async () => {
    route({
      "GET me/servant/eligibility": elig(),
      "POST me/servant": mine({ status: "PENDING", verifiedAt: null, identity: { status: null, source: null, note: null } }),
    });
    render(<ServantSpace />);
    fireEvent.click(await screen.findByRole("button", { name: "Non" }));
    fireEvent.change(screen.getByLabelText("Type de serviteur"), { target: { value: "t-prophete" } });
    fireEvent.change(screen.getByLabelText("Nom public"), { target: { value: "Prophète Jean K." } });
    fireEvent.change(screen.getByLabelText("Présentation"), { target: { value: "Bio" } });
    expect(screen.queryByLabelText("Lien de votre photo (facultatif)")).toBeNull();
    expect(screen.getByText(/C’est la photo de votre compte/)).toBeTruthy();
    expect(document.querySelector('img[src="https://cdn.test/moi.jpg"]')).toBeTruthy();
    expect(screen.getByRole("link", { name: "Changer ma photo" }).getAttribute("href")).toBe("/profil");
    fireEvent.click(screen.getByRole("button", { name: "Envoyer ma demande" }));
    expect(screen.getByRole("alert").textContent).toMatch(/déclaration sur l’honneur/);
    expect(api.mock.calls.some((c) => c[0] === "me/servant")).toBe(false);
    fireEvent.click(screen.getByRole("checkbox"));
    fireEvent.click(screen.getByRole("button", { name: "Envoyer ma demande" }));
    await screen.findByText(/Dernière étape : envoyez votre identité/);
    const post = api.mock.calls.find((c) => c[0] === "me/servant" && c[1]?.method === "POST")![1] as { body: Record<string, unknown> };
    expect(post.body).toMatchObject({ typeId: "t-prophete", displayName: "Prophète Jean K.", bio: "Bio", noChurch: true });
    expect(post.body).not.toHaveProperty("photoUrl");
    expect(screen.getByLabelText("Numéro de la pièce")).toBeTruthy();
  });

  it("identité déjà vérifiée (reprise d'intercesseur) : l'étape identité est sautée", async () => {
    route({
      "GET me/servant/eligibility": elig({ hasProfile: true, status: "PENDING" }),
      "GET me/servant": mine({ status: "PENDING", verifiedAt: null, identity: { status: "VERIFIED", source: "INTERCESSOR", note: null } }),
    });
    render(<ServantSpace />);
    await screen.findByText("En vérification");
    expect(screen.getByText(/identité d’intercesseur, déjà vérifiée, est reprise/)).toBeTruthy();
    expect(screen.queryByLabelText("Numéro de la pièce")).toBeNull();
  });

  it("identité refusée : motif et formulaire de renvoi", async () => {
    route({
      "GET me/servant/eligibility": elig({ hasProfile: true, status: "PENDING" }),
      "GET me/servant": mine({ status: "PENDING", identity: { status: "REJECTED", source: "SERVANT", note: "Selfie flou" } }),
    });
    render(<ServantSpace />);
    await screen.findByText(/Votre identité a été refusée : Selfie flou/);
    expect(screen.getByLabelText("Numéro de la pièce")).toBeTruthy();
  });

  it("refusé : motif affiché et profil modifiable ; changer le nom prévient d'une revérification", async () => {
    route({
      "GET me/servant/eligibility": elig({ hasProfile: true, status: "REJECTED" }),
      "GET me/servant": mine({ status: "REJECTED", verificationNote: "Photo manquante" }),
    });
    render(<ServantSpace />);
    await screen.findByText("Motif : Photo manquante");
    fireEvent.click(screen.getByRole("button", { name: "Modifier mon profil" }));
    expect(screen.queryByText(/remet votre profil en vérification/)).toBeNull();
    fireEvent.change(screen.getByLabelText("Nom public"), { target: { value: "Jean Kouassi" } });
    expect(screen.getByText(/remet votre profil en vérification/)).toBeTruthy();
  });

  it("serviteur validé : sa page publique, ses abonnés", async () => {
    route({ "GET me/servant/eligibility": elig({ hasProfile: true, status: "VERIFIED" }), "GET me/servant": mine() });
    render(<ServantSpace />);
    await screen.findByText("Mon espace serviteur");
    expect(screen.getByText("12 abonnés")).toBeTruthy();
    expect(screen.getByRole("link", { name: "Voir ma page publique" }).getAttribute("href")).toBe("/serviteurs/prophete-jean-k");
  });

  it("suspendu pour cause d'église : bandeau, motif, bouton de réactivation seulement si permis", async () => {
    const suspended = mine({ status: "SUSPENDED", suspensionReason: "CHURCH_ROLE", verificationNote: "Prédicateur d’une église", canRequestReactivation: true });
    route({
      "GET me/servant/eligibility": elig({ hasProfile: true, status: "SUSPENDED" }),
      "GET me/servant": suspended,
      "POST me/servant/reactivation": { ...suspended, status: "PENDING", canRequestReactivation: false, reactivationRequestedAt: "2026-12-20T10:00:00Z" },
    });
    render(<ServantSpace />);
    await screen.findByText("Votre profil est suspendu");
    expect(screen.getByText("Motif : Prédicateur d’une église")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Modifier mon profil" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Demander la réactivation" }));
    await waitFor(() => expect(api).toHaveBeenCalledWith("me/servant/reactivation", { method: "POST", auth: true }));
    await screen.findByText("En vérification");
    expect(screen.queryByText("Votre profil est suspendu")).toBeNull();
  });

  it("suspendu sans droit de réactivation (église actuelle) : renvoi vers pro., pas de bouton", async () => {
    route({
      "GET me/servant/eligibility": elig({ hasProfile: true, status: "SUSPENDED", church: { id: "o1", name: "Église Source de Vie" } }),
      "GET me/servant": mine({ status: "SUSPENDED", suspensionReason: "CHURCH_ROLE", church: { id: "o1", name: "Église Source de Vie" }, verificationNote: null }),
    });
    render(<ServantSpace />);
    await screen.findByText(/Église concernée : Église Source de Vie/);
    expect(screen.getByRole("link", { name: "Gérer mon ministère sur pro.eclesify.com" }).getAttribute("href")).toBe(PRO);
    expect(screen.queryByRole("button", { name: "Demander la réactivation" })).toBeNull();
  });

  it("erreur de chargement : message et bouton Réessayer", async () => {
    api.mockRejectedValueOnce(new ApiError(500, {}));
    route({ "GET me/servant/eligibility": elig() });
    render(<ServantSpace />);
    await screen.findByRole("alert");
    fireEvent.click(screen.getByRole("button", { name: "Réessayer" }));
    await screen.findByText("Dirigez-vous une église, ou y prêchez-vous ?");
  });
});
