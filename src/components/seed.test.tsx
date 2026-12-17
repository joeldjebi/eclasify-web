// @vitest-environment jsdom
/** Semer : création du paiement puis redirection, page de retour (attente, réussi, échec). L'API est simulée. */
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@/lib/errors";
import type { SeedTarget, SeedView } from "@/lib/seed";
import type { Country } from "@/lib/types";
import { setTestLocale } from "@/test/intl";
import { SeedFlow } from "./SeedFlow";
import { retryHref, SeedResult } from "./SeedResult";

const push = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }), usePathname: () => "/semer/m1" }));
vi.mock("next/link", () => ({
  default: ({ href, children, ...rest }: { href: string; children: React.ReactNode; prefetch?: boolean }) => (
    <a href={href} {...{ ...rest, prefetch: undefined }}>
      {children}
    </a>
  ),
}));
const session = { status: "authenticated" as "authenticated" | "guest" | "unknown", me: null };
vi.mock("@/lib/client/hooks", async (orig) => ({ ...(await orig<typeof import("@/lib/client/hooks")>()), useSession: () => session }));
const api = vi.fn();
vi.mock("@/lib/client/session", async (orig) => ({ ...(await orig<typeof import("@/lib/client/session")>()), api: (...a: unknown[]) => api(...a) }));

const assign = vi.fn();
const target: SeedTarget = { payload: { teachingId: "m1" }, title: "La grâce", orgName: "Église Source", coverUrl: null, kicker: "kickerTeaching", backHref: "/t/m1", backLabel: "backTeaching" };
const country = { currencySymbol: "FCFA", suggestedAmounts: ["500", "1000", "2000"], minAmount: "200", maxAmount: "100000", paymentMethods: [] } as unknown as Country;

const seed = (patch: Partial<SeedView> = {}): SeedView => ({
  id: "s1",
  reference: "ECL-AAAA2222-BBBB3333",
  status: "PENDING",
  amount: 1000,
  currencySymbol: "FCFA",
  message: null,
  createdAt: "2026-12-21T10:00:00Z",
  paidAt: null,
  paymentUrl: "https://pay.fineopay.test/c/1",
  target: { type: "TEACHING", id: "m1", title: "La grâce" },
  organization: { id: "o1", name: "Église Source" },
  receipt: null,
  ...patch,
});

beforeEach(() => {
  session.status = "authenticated";
  api.mockReset();
  push.mockReset();
  assign.mockReset();
  vi.stubGlobal("location", { ...window.location, assign });
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

const quoteOf = (patch: Record<string, unknown> = {}) => ({
  type: "SEED", price: 1000, serviceFee: 50, serviceFeeRate: 5, total: 1050, net: 1000, feeBearer: "PAYER",
  currency: "XOF", currencySymbol: "FCFA", currencyDecimals: 0, ...patch,
});
const targetQ: SeedTarget = { ...target, branchId: "b1" };

describe("SeedFlow : frais de service", () => {
  it("PAYER : détail semence, frais, total, et bouton avec le total", async () => {
    api.mockImplementation((path: string) => (path.startsWith("seeds/quote") ? Promise.resolve(quoteOf()) : Promise.resolve(seed())));
    render(<SeedFlow target={targetQ} country={country} />);
    await screen.findByText("Frais de service");
    expect(api).toHaveBeenCalledWith("seeds/quote?branchId=b1&amount=1000&type=SEED", expect.anything());
    expect(screen.getByText(/couvrent le paiement mobile/)).toBeTruthy();
    expect(screen.getByRole("button", { name: /^Semer 1\u202f050/ })).toBeTruthy();
  });

  it("ORGANIZATION : pas de ligne de frais, total = prix, mention de l'église", async () => {
    api.mockImplementation((path: string) =>
      path.startsWith("seeds/quote") ? Promise.resolve(quoteOf({ feeBearer: "ORGANIZATION", total: 1000, net: 950 })) : Promise.resolve(seed()),
    );
    render(<SeedFlow target={targetQ} country={country} />);
    await screen.findByText("Les frais sont pris en charge par l'église.");
    expect(screen.queryByText("Frais de service")).toBeNull();
    expect(screen.getByRole("button", { name: /^Semer 1\u202f000/ })).toBeTruthy();
  });

  it("frais payés par le fidèle : pas de ligne de frais, bouton au prix, mention de l'opérateur", async () => {
    api.mockImplementation((path: string) =>
      path.startsWith("seeds/quote")
        ? Promise.resolve(quoteOf({ serviceFee: 0, serviceFeeRate: 0, total: 1000, providerFeesPaidByPayer: true }))
        : Promise.resolve(seed()),
    );
    render(<SeedFlow target={targetQ} country={country} />);
    await screen.findByText("Des frais de l'opérateur de paiement peuvent s'ajouter sur la page de paiement.");
    expect(screen.queryByText("Frais de service")).toBeNull();
    expect(screen.getByRole("button", { name: /^Semer 1\u202f000/ })).toBeTruthy();
  });

  it("mention absente quand les frais de service sont actifs ou que le champ manque", async () => {
    api.mockImplementation((path: string) => (path.startsWith("seeds/quote") ? Promise.resolve(quoteOf()) : Promise.resolve(seed())));
    render(<SeedFlow target={targetQ} country={country} />);
    await screen.findByText("Frais de service");
    expect(screen.queryByText(/frais de l'opérateur de paiement/)).toBeNull();
  });

  it("devis en échec : montant seul, paiement toujours possible", async () => {
    api.mockImplementation((path: string) =>
      path.startsWith("seeds/quote") ? Promise.reject(new ApiError(500, { message: "x" })) : Promise.resolve(seed()),
    );
    render(<SeedFlow target={targetQ} country={country} />);
    await waitFor(() => expect(api).toHaveBeenCalled());
    await waitFor(() => expect(screen.queryByText("Calcul du total…")).toBeNull());
    expect(screen.queryByText("Frais de service")).toBeNull();
    const btn = screen.getByRole("button", { name: /^Semer 1\u202f000/ }) as HTMLButtonElement;
    expect(btn.disabled).toBe(false);
    fireEvent.click(btn);
    await waitFor(() => expect(assign).toHaveBeenCalled());
  });
});

describe("SeedFlow", () => {
  it("crée la semence puis redirige vers la page de paiement FineoPay", async () => {
    api.mockResolvedValue(seed());
    render(<SeedFlow target={target} country={country} />);
    fireEvent.change(screen.getByLabelText(/Un mot pour le prédicateur/), { target: { value: "Merci" } });
    fireEvent.click(screen.getByRole("button", { name: /^Semer/ }));
    await waitFor(() => expect(assign).toHaveBeenCalledWith("https://pay.fineopay.test/c/1"));
    expect(api).toHaveBeenCalledWith("seeds", { method: "POST", auth: true, body: { teachingId: "m1", amount: 1000, message: "Merci", client: "web" } });
  });

  it("refuse un montant hors limites sans appeler l'API", () => {
    render(<SeedFlow target={target} country={country} />);
    fireEvent.change(screen.getByPlaceholderText("Autre montant"), { target: { value: "50" } });
    expect((screen.getByRole("button", { name: /^Semer/ }) as HTMLButtonElement).disabled).toBe(true);
    expect(api).not.toHaveBeenCalled();
  });

  it("renvoie un visiteur vers la connexion", () => {
    session.status = "guest";
    render(<SeedFlow target={target} country={country} />);
    fireEvent.click(screen.getByRole("button", { name: /^Semer/ }));
    expect(push).toHaveBeenCalledWith("/connexion?next=%2Fsemer%2Fm1");
    expect(api).not.toHaveBeenCalled();
  });

  it("montre l'erreur de l'API et reste sur la page", async () => {
    api.mockRejectedValue(new ApiError(502, { message: "Le paiement n’a pas pu être préparé." }));
    render(<SeedFlow target={target} country={country} />);
    fireEvent.click(screen.getByRole("button", { name: /^Semer/ }));
    await screen.findByRole("alert");
    expect(assign).not.toHaveBeenCalled();
  });

  it("en anglais", () => {
    setTestLocale("en");
    render(<SeedFlow target={target} country={country} />);
    expect(screen.getByRole("button", { name: /^Sow/ })).toBeTruthy();
    expect(screen.getByText(/pick Orange Money/)).toBeTruthy();
  });
});

describe("SeedResult", () => {
  it("attend, puis affiche le reçu quand le paiement réussit", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    api.mockResolvedValueOnce(seed()).mockResolvedValue(
      seed({ status: "SUCCEEDED", paidAt: "2026-12-21T10:01:00Z", paymentUrl: null, receipt: { number: "REC-202612-ABCD2345", issuedAt: "2026-12-21T10:01:00Z", amount: 1000, currencySymbol: "FCFA", organization: "Église Source", target: "La grâce" } }),
    );
    render(<SeedResult id="s1" fromApp={false} />);
    await screen.findByText("Nous attendons la confirmation du paiement");
    await act(async () => {
      await vi.advanceTimersByTimeAsync(3100);
    });
    await screen.findByText("Merci, votre semence est reçue");
    expect(screen.getByText("REC-202612-ABCD2345")).toBeTruthy();
    expect(api).toHaveBeenCalledWith("seeds/s1", expect.objectContaining({ auth: true }));
  });

  it("reçu avec frais : semence, frais de service, total payé", async () => {
    api.mockResolvedValue(
      seed({ status: "SUCCEEDED", paymentUrl: null, price: 1000, serviceFee: 50, total: 1050, feeBearer: "PAYER", paidAt: "2026-12-21T10:01:00Z",
        receipt: { number: "REC-1", issuedAt: "2026-12-21T10:01:00Z", amount: 1050, price: 1000, serviceFee: 50, currencySymbol: "FCFA", organization: "Église Source", target: "La grâce" } }),
    );
    render(<SeedResult id="s1" fromApp={false} />);
    await screen.findByText("Total payé");
    expect(screen.getByText("Frais de service")).toBeTruthy();
    expect(screen.getByText(/1 050 FCFA/)).toBeTruthy();
  });

  it("propose « Réessayer » après un échec", async () => {
    api.mockResolvedValue(seed({ status: "FAILED", paymentUrl: null }));
    render(<SeedResult id="s1" fromApp={false} />);
    await screen.findByText("Le paiement n'a pas abouti");
    expect(screen.getByRole("link", { name: "Réessayer" }).getAttribute("href")).toBe("/semer/m1");
  });

  it("invite un visiteur à se connecter", () => {
    session.status = "guest";
    render(<SeedResult id="s1" fromApp={false} />);
    expect(screen.getByRole("link", { name: "Se connecter" }).getAttribute("href")).toBe("/connexion?next=%2Fsemer%2Fretour%2Fs1");
  });

  it("depuis l'app : renvoie vers le lien profond, sans interroger l'API", () => {
    render(<SeedResult id="s1" fromApp />);
    expect(screen.getByRole("link", { name: "Ouvrir l'application" }).getAttribute("href")).toBe("eclesify://app/seed-return/s1");
    expect(api).not.toHaveBeenCalled();
  });

  it("en anglais", async () => {
    setTestLocale("en");
    api.mockResolvedValue(seed({ status: "EXPIRED", paymentUrl: null }));
    render(<SeedResult id="s1" fromApp={false} />);
    await screen.findByText("The payment didn't go through");
    expect(screen.getByRole("link", { name: "Try again" })).toBeTruthy();
  });

  it("adresse de réessai selon la cible", () => {
    expect(retryHref(seed({ target: { type: "LIVE", id: "l1", title: "x" } }))).toBe("/live/l1/semer");
    expect(retryHref(seed({ target: { type: "ORGANIZATION", id: "o1", title: "x" } }))).toBe("/accueil");
  });
});
