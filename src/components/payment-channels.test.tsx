// @vitest-environment jsdom
/** Moyens de paiement de l'agrégateur PSP : sélecteur, devis relancé, création avec canal, instructions et attente. L'API est simulée. */
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError } from "@/lib/errors";
import type { SeedTarget } from "@/lib/seed";
import type { ShopProduct } from "@/lib/shop";
import type { Country } from "@/lib/types";
import { instructionsOf, pspChannels } from "@/lib/payment";
import { isProxyAllowed } from "@/lib/bff/core";
import { ProductView } from "./ProductView";
import { SeedFlow } from "./SeedFlow";

const push = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }), usePathname: () => "/semer/m1" }));
vi.mock("next/link", () => ({
  default: ({ href, children }: { href: string; children: React.ReactNode }) => <a href={href}>{children}</a>,
}));
const session = { status: "authenticated" as const, me: null };
vi.mock("@/lib/client/hooks", async (orig) => ({ ...(await orig<typeof import("@/lib/client/hooks")>()), useSession: () => session }));
const api = vi.fn();
vi.mock("@/lib/client/session", async (orig) => ({ ...(await orig<typeof import("@/lib/client/session")>()), api: (...a: unknown[]) => api(...a) }));
const assign = vi.fn();

const CHANNELS = [
  { code: "OM", name: "Orange Money", type: "mobile_money" },
  { code: "CARD", name: "Visa / Mastercard", type: "card" },
];
const target: SeedTarget = { payload: { teachingId: "m1" }, branchId: "b1", title: "La grâce", orgName: "Église Source", coverUrl: null, kicker: "kickerTeaching", backHref: "/t/m1", backLabel: "backTeaching" };
const country = { currencySymbol: "FCFA", suggestedAmounts: ["500", "1000", "2000"], minAmount: "200", maxAmount: "100000", paymentMethods: [] } as unknown as Country;

const seedQuote = (patch: Record<string, unknown> = {}) => ({
  type: "SEED", price: 1000, serviceFee: 50, serviceFeeRate: 5, total: 1050, net: 1000, feeBearer: "PAYER",
  currency: "XOF", currencySymbol: "FCFA", currencyDecimals: 0, provider: "FINEOPAY_PSP", channel: null, channels: CHANNELS, ...patch,
});
const seedRes = (patch: Record<string, unknown> = {}) => ({
  id: "s1", reference: "R1", status: "PENDING", amount: 1000, currencySymbol: "FCFA", message: null, createdAt: "2026-12-21T10:00:00Z", paidAt: null,
  paymentUrl: "https://pay.test/x", target: { type: "TEACHING", id: "m1", title: "La grâce" }, organization: { id: "o1", name: "Église Source" }, receipt: null,
  provider: "FINEOPAY_PSP", channel: "OM", validationData: null, ...patch,
});

beforeEach(() => {
  api.mockReset();
  push.mockReset();
  assign.mockReset();
  localStorage.clear();
  vi.stubGlobal("location", { ...window.location, assign });
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

const seedApi = (create: () => unknown, quote: (path: string) => unknown = () => seedQuote()) =>
  api.mockImplementation((path: string) => {
    if (path.startsWith("seeds/quote")) return Promise.resolve(quote(path));
    if (path === "seeds") return Promise.resolve().then(create);
    return Promise.resolve(seedRes());
  });
const sowButton = () => screen.getByRole("button", { name: /^Donner/ }) as HTMLButtonElement;

describe("règles", () => {
  it("canaux seulement avec PSP et liste non vide ; instructions nettoyées", () => {
    expect(pspChannels({ provider: "FINEOPAY_LINK", channels: [] })).toBeNull();
    expect(pspChannels({})).toBeNull();
    expect(pspChannels({ provider: "FINEOPAY_PSP", channels: [] })).toBeNull();
    expect(pspChannels({ provider: "FINEOPAY_PSP", channels: [{ code: "A", name: "A", type: "card" }] })).toHaveLength(1);
    expect(instructionsOf({ validationData: null })).toBeNull();
    expect(instructionsOf({ validationData: [{ method: "ussd", data: " " }] })).toBeNull();
    expect(instructionsOf({ validationData: [{ method: "ussd", data: "#144#" }] })).toEqual([{ method: "ussd", data: "#144#" }]);
  });
  it("le relais laisse passer le devis avec canal et la création", () => {
    expect(isProxyAllowed("GET", "seeds/quote")).toBe(true);
    expect(isProxyAllowed("GET", "shop/quote")).toBe(true);
    expect(isProxyAllowed("POST", "seeds")).toBe(true);
    expect(isProxyAllowed("POST", "shop/orders")).toBe(true);
  });
});

describe("SeedFlow avec FineoPay PSP", () => {
  it("affiche le sélecteur, bouton désactivé sans canal, devis relancé au changement, création avec canal puis redirection", async () => {
    seedApi(() => seedRes(), (path) => (path.includes("channel=CARD") ? seedQuote({ serviceFee: 80, total: 1080, channel: "CARD" }) : seedQuote()));
    render(<SeedFlow target={target} country={country} />);
    await screen.findByRole("radio", { name: /Orange Money/ });
    expect(screen.getByText("Choisissez un moyen de paiement")).toBeTruthy();
    expect(screen.getAllByText(/Mobile Money/).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/Carte/).length).toBeGreaterThan(0);
    expect(sowButton().disabled).toBe(true);
    expect(screen.queryByText(/Vous choisirez Orange Money/)).toBeNull();

    fireEvent.click(screen.getByRole("radio", { name: /Visa/ }));
    await waitFor(() => expect(api).toHaveBeenCalledWith("seeds/quote?branchId=b1&amount=1000&type=SEED&channel=CARD", expect.anything()));
    await waitFor(() => expect(sowButton().textContent).toContain("1 080"));
    expect(screen.getByRole("radio", { name: /Visa/ }).getAttribute("aria-checked")).toBe("true");

    fireEvent.click(sowButton());
    await waitFor(() => expect(assign).toHaveBeenCalledWith("https://pay.test/x"));
    expect(api).toHaveBeenCalledWith("seeds", { method: "POST", auth: true, body: { teachingId: "m1", amount: 1000, channel: "CARD", client: "web" } });
    expect(localStorage.getItem("ecl.payChannel")).toBe('"CARD"');
  });

  it("présélectionne le dernier canal utilisé s'il est encore proposé, sinon rien", async () => {
    localStorage.setItem("ecl.payChannel", '"OM"');
    seedApi(() => seedRes());
    const { unmount } = render(<SeedFlow target={target} country={country} />);
    await waitFor(() => expect(screen.getByRole("radio", { name: /Orange Money/ }).getAttribute("aria-checked")).toBe("true"));
    await waitFor(() => expect(api).toHaveBeenCalledWith("seeds/quote?branchId=b1&amount=1000&type=SEED&channel=OM", expect.anything()));
    await waitFor(() => expect(sowButton().disabled).toBe(false));
    unmount();

    localStorage.setItem("ecl.payChannel", '"GONE"');
    render(<SeedFlow target={target} country={country} />);
    await screen.findByRole("radio", { name: /Orange Money/ });
    expect(screen.getByRole("radio", { name: /Orange Money/ }).getAttribute("aria-checked")).toBe("false");
    expect(sowButton().disabled).toBe(true);
  });

  it("sans URL : instructions (code copiable), interrogation du statut puis page de résultat", async () => {
    localStorage.setItem("ecl.payChannel", '"OM"');
    const writeText = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal("navigator", { ...window.navigator, clipboard: { writeText } });
    let status = "PENDING";
    api.mockImplementation((path: string) => {
      if (path.startsWith("seeds/quote")) return Promise.resolve(seedQuote());
      if (path === "seeds")
        return Promise.resolve(seedRes({ paymentUrl: null, validationData: [{ method: "ussd", data: "#144*82#" }, { method: "message", data: "Validez sur votre téléphone." }] }));
      return Promise.resolve(seedRes({ status }));
    });
    render(<SeedFlow target={target} country={country} />);
    await waitFor(() => expect(sowButton().disabled).toBe(false));
    await waitFor(() => expect(screen.queryByText("Calcul du total…")).toBeNull());
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    await act(async () => {
      fireEvent.click(sowButton());
    });
    expect(assign).not.toHaveBeenCalled();
    expect(screen.getByText("#144*82#").tagName).toBe("CODE");
    expect(screen.getByText("Validez sur votre téléphone.")).toBeTruthy();
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Copier" }));
    });
    expect(writeText).toHaveBeenCalledWith("#144*82#");

    await act(async () => {
      await vi.advanceTimersByTimeAsync(3000);
    });
    expect(api).toHaveBeenCalledWith("seeds/s1", expect.anything());
    expect(push).not.toHaveBeenCalled();
    status = "SUCCEEDED";
    await act(async () => {
      await vi.advanceTimersByTimeAsync(3000);
    });
    expect(push).toHaveBeenCalledWith("/semer/retour/s1");
  });

  it("après ~3 min sans confirmation : « Vérifier à nouveau »", async () => {
    localStorage.setItem("ecl.payChannel", '"OM"');
    api.mockImplementation((path: string) => {
      if (path.startsWith("seeds/quote")) return Promise.resolve(seedQuote());
      if (path === "seeds") return Promise.resolve(seedRes({ paymentUrl: null, validationData: [{ method: "message", data: "Validez." }] }));
      return Promise.resolve(seedRes());
    });
    render(<SeedFlow target={target} country={country} />);
    await waitFor(() => expect(sowButton().disabled).toBe(false));
    await waitFor(() => expect(screen.queryByText("Calcul du total…")).toBeNull());
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    await act(async () => {
      fireEvent.click(sowButton());
    });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(3000 * 61);
    });
    expect(screen.getByRole("button", { name: "Vérifier à nouveau" })).toBeTruthy();
    expect(push).not.toHaveBeenCalled();
  });

  it("lien de validation : bouton « Ouvrir »", async () => {
    localStorage.setItem("ecl.payChannel", '"OM"');
    api.mockImplementation((path: string) => {
      if (path.startsWith("seeds/quote")) return Promise.resolve(seedQuote());
      if (path === "seeds") return Promise.resolve(seedRes({ paymentUrl: null, validationData: [{ method: "link", data: "https://wave.test/pay" }] }));
      return Promise.resolve(seedRes());
    });
    render(<SeedFlow target={target} country={country} />);
    await waitFor(() => expect(sowButton().disabled).toBe(false));
    fireEvent.click(sowButton());
    const a = await screen.findByRole("link", { name: /Ouvrir/ });
    expect(a.getAttribute("href")).toBe("https://wave.test/pay");
  });

  it.each([
    [400, "Ce moyen de paiement n'est pas disponible."],
    [503, "Le paiement n'est pas configuré."],
  ])("erreur %i lisible près du bouton, saisie conservée", async (status, text) => {
    localStorage.setItem("ecl.payChannel", '"OM"');
    api.mockImplementation((path: string) => {
      if (path.startsWith("seeds/quote")) return Promise.resolve(seedQuote());
      return Promise.reject(new ApiError(status, { message: text }));
    });
    render(<SeedFlow target={target} country={country} />);
    await waitFor(() => expect(sowButton().disabled).toBe(false));
    fireEvent.change(screen.getByRole("textbox", { name: /Un mot/ }), { target: { value: "Merci" } });
    fireEvent.click(sowButton());
    const alert = await screen.findByRole("alert");
    if (status === 400) expect(alert.textContent).toBe(text);
    expect(assign).not.toHaveBeenCalled();
    expect((screen.getByRole("textbox", { name: /Un mot/ }) as HTMLTextAreaElement).value).toBe("Merci");
    expect(sowButton().disabled).toBe(false);
  });
});

describe("SeedFlow avec l'agrégateur à lien", () => {
  it("aucun sélecteur ni changement de parcours", async () => {
    seedApi(() => seedRes({ provider: "FINEOPAY_LINK", channel: null }), () => seedQuote({ provider: "FINEOPAY_LINK", channels: [] }));
    render(<SeedFlow target={target} country={country} />);
    await screen.findByText("Frais de service");
    expect(screen.queryByRole("radio")).toBeNull();
    expect(screen.getByText(/Vous choisirez Orange Money/)).toBeTruthy();
    fireEvent.click(sowButton());
    await waitFor(() => expect(assign).toHaveBeenCalledWith("https://pay.test/x"));
    expect(api).toHaveBeenCalledWith("seeds", { method: "POST", auth: true, body: { teachingId: "m1", amount: 1000, client: "web" } });
  });
});

describe("ProductView avec FineoPay PSP", () => {
  const product = {
    id: "p1", title: "Le livre", category: "BOOK", image: null, priceMin: 5000, priceMax: 5000, available: true, currencyCode: "XOF", currencySymbol: "FCFA", currencyDecimals: 0,
    organization: { id: "o1", name: "Église Source", slug: "eglise-source" }, description: null, images: [], maxPerOrder: null,
    variants: [{ id: "v1", name: "Broché", price: 5000, available: true }],
    branches: [{ id: "b1", name: "Cocody", city: null, address: null, stock: [{ variantId: "v1", available: 3 }] }],
    teachings: [], series: [],
  } as ShopProduct;
  const shopQuote = (patch: Record<string, unknown> = {}) => ({
    variantId: "v1", productId: "p1", quantity: 1, unitPrice: 5000, subtotal: 5000, serviceFee: 250, serviceFeeRate: 5, total: 5250, feeBearer: "PAYER",
    providerFeesPaidByPayer: false, currency: "XOF", currencySymbol: "FCFA", currencyDecimals: 0, provider: "FINEOPAY_PSP", channel: null, channels: CHANNELS, ...patch,
  });
  const orderRes = (patch: Record<string, unknown> = {}) => ({ id: "o9", status: "PENDING_PAYMENT", checkoutUrl: "https://pay.test/o", provider: "FINEOPAY_PSP", channel: "OM", validationData: null, ...patch });
  const buyButton = () => screen.getByRole("button", { name: /^Acheter/ }) as HTMLButtonElement;

  it("sélecteur, bouton désactivé, devis avec canal, commande avec canal puis redirection", async () => {
    api.mockImplementation((path: string) => {
      if (path.startsWith("shop/quote")) return Promise.resolve(shopQuote());
      return Promise.resolve(orderRes());
    });
    render(<ProductView product={product} />);
    await screen.findByRole("radio", { name: /Orange Money/ });
    expect(buyButton().disabled).toBe(true);
    fireEvent.click(screen.getByRole("radio", { name: /Orange Money/ }));
    await waitFor(() => expect(api).toHaveBeenCalledWith("shop/quote?variantId=v1&branchId=b1&quantity=1&channel=OM", expect.anything()));
    await waitFor(() => expect(buyButton().disabled).toBe(false));
    fireEvent.click(buyButton());
    await waitFor(() => expect(assign).toHaveBeenCalledWith("https://pay.test/o"));
    expect(api).toHaveBeenCalledWith("shop/orders", { method: "POST", auth: true, body: { variantId: "v1", branchId: "b1", quantity: 1, channel: "OM", client: "web" } });
  });

  it("sans URL : instructions puis résultat de la commande ; erreur 400 lisible", async () => {
    localStorage.setItem("ecl.payChannel", '"OM"');
    let fail = false;
    let status = "PENDING_PAYMENT";
    api.mockImplementation((path: string) => {
      if (path.startsWith("shop/quote")) return Promise.resolve(shopQuote());
      if (path === "shop/orders")
        return fail ? Promise.reject(new ApiError(400, { message: "Ce moyen de paiement n'est pas disponible." })) : Promise.resolve(orderRes({ checkoutUrl: null, validationData: [{ method: "ussd", data: "*144#" }] }));
      return Promise.resolve(orderRes({ status }));
    });
    render(<ProductView product={product} />);
    await waitFor(() => expect(buyButton().disabled).toBe(false));
    await waitFor(() => expect(screen.queryByText("Calcul du total…")).toBeNull());
    fail = true;
    fireEvent.click(buyButton());
    expect((await screen.findByRole("alert")).textContent).toBe("Ce moyen de paiement n'est pas disponible.");
    fail = false;
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    await act(async () => {
      fireEvent.click(buyButton());
    });
    expect(screen.getByText("*144#").tagName).toBe("CODE");
    status = "PAID";
    await act(async () => {
      await vi.advanceTimersByTimeAsync(3000);
    });
    expect(push).toHaveBeenCalledWith("/boutique/retour/o9");
  });

  it("agrégateur à lien : aucun sélecteur", async () => {
    api.mockImplementation(() => Promise.resolve(shopQuote({ provider: "FINEOPAY_LINK", channels: [] })));
    render(<ProductView product={product} />);
    await screen.findByText("Frais de service");
    expect(screen.queryByRole("radio")).toBeNull();
    expect(buyButton().disabled).toBe(false);
  });
});
