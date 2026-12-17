// @vitest-environment jsdom
/** Boutique : grille et filtres, page produit (variante, branche, quantité, devis, achat), retour de paiement, mes achats, carte du livre. L'API est simulée. */
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { setTestLocale } from "@/test/intl";
import { clampQuantity, isFromApp, maxQuantity, orderOutcome, priceLabel, branchesFor, type OrderView, type ShopProduct, type ShopProductCard } from "@/lib/shop";
import { ChurchShop } from "./ChurchShop";
import { MyOrders } from "./MyOrders";
import { ProductView } from "./ProductView";
import { ShopResult } from "./ShopResult";
import { TeachingBookCard } from "./TeachingBookCard";

const push = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }), usePathname: () => "/boutique/produit/p1" }));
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

const card = (patch: Partial<ShopProductCard> = {}): ShopProductCard => ({
  id: "p1", title: "Le livre de la grâce", category: "BOOK", image: null, priceMin: 5000, priceMax: 5000, available: true,
  currencyCode: "XOF", currencySymbol: "FCFA", currencyDecimals: 0, organization: { id: "o1", name: "Église Source", slug: "eglise-source" }, ...patch,
});
const product = (patch: Partial<ShopProduct> = {}): ShopProduct => ({
  ...card({ priceMin: 5000, priceMax: 8000 }),
  description: "Un livre pour grandir.",
  images: [],
  maxPerOrder: null,
  variants: [
    { id: "v1", name: "Broché", price: 5000, available: true },
    { id: "v2", name: "Relié", price: 8000, available: true },
    { id: "v3", name: "Collector", price: 12000, available: false },
  ],
  branches: [
    { id: "b1", name: "Cocody", city: "Abidjan", address: "Rue des Jardins", stock: [{ variantId: "v1", available: 3 }, { variantId: "v2", available: 10 }] },
    { id: "b2", name: "Yopougon", city: null, address: null, stock: [{ variantId: "v2", available: 5 }] },
  ],
  teachings: [{ id: "t1", title: "La grâce suffit" }],
  series: [{ id: "s1", title: "Grandir" }],
  ...patch,
});
const quoteOf = (patch: Record<string, unknown> = {}) => ({
  variantId: "v1", productId: "p1", quantity: 1, unitPrice: 5000, subtotal: 5000, serviceFee: 250, serviceFeeRate: 5, total: 5250,
  feeBearer: "PAYER", providerFeesPaidByPayer: false, currency: "XOF", currencySymbol: "FCFA", currencyDecimals: 0, ...patch,
});
const order = (patch: Partial<OrderView> = {}): OrderView => ({
  id: "o1", number: "CMD-0001", status: "PENDING_PAYMENT", organization: { id: "org1", name: "Église Source", slug: "eglise-source" },
  branch: { id: "b1", name: "Cocody", city: "Abidjan", address: "Rue des Jardins" },
  items: [{ id: "i1", productId: "p1", variantId: "v1", productTitle: "Le livre de la grâce", variantName: "Broché", image: null, unitPrice: 5000, quantity: 2, lineTotal: 10000 }],
  subtotal: 10000, serviceFee: 0, total: 10000, providerFeesPaidByPayer: false, currencySymbol: "FCFA", receiptNumber: null,
  checkoutUrl: "https://pay.fineopay.test/c/1", reservedUntil: null, createdAt: "2026-12-21T10:00:00Z", paidAt: null, readyAt: null, pickedUpAt: null,
  pickupCode: null, pickupToken: null, ...patch,
});
const paid = (patch: Partial<OrderView> = {}) => order({ status: "PAID", paidAt: "2026-12-21T10:01:00Z", checkoutUrl: null, pickupCode: "K7M2QX", pickupToken: "tok.signed", ...patch });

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

describe("règles de la boutique", () => {
  it("libellé de prix : exact ou « à partir de »", () => {
    const from = (p: string) => `dès ${p}`;
    expect(priceLabel(card(), from, "fr")).toMatch(/^5\s?000\sFCFA$/);
    expect(priceLabel(card({ priceMax: 8000 }), from, "fr")).toMatch(/^dès 5\s?000\sFCFA$/);
    expect(priceLabel(card({ priceMin: null, priceMax: null }), from, "fr")).toBeNull();
  });
  it("branches avec stock, quantité maximale et bornes", () => {
    const p = product({ maxPerOrder: 4 });
    expect(branchesFor(p, "v1").map((b) => b.id)).toEqual(["b1"]);
    expect(branchesFor(p, "v2").map((b) => b.id)).toEqual(["b1", "b2"]);
    expect(maxQuantity(p, "v1", "b1")).toBe(3);
    expect(maxQuantity(p, "v2", "b1")).toBe(4);
    expect(maxQuantity(p, "v1", "b2")).toBe(0);
    expect(clampQuantity(99, 3)).toBe(3);
    expect(clampQuantity(0, 3)).toBe(1);
    expect(clampQuantity(Number.NaN, 3)).toBe(1);
  });
  it("issue d'une commande et retour de l'app", () => {
    expect(orderOutcome("PENDING_PAYMENT")).toBe("pending");
    expect(orderOutcome("PAID")).toBe("success");
    expect(orderOutcome("PICKED_UP")).toBe("success");
    expect(orderOutcome("EXPIRED")).toBe("failed");
    expect(isFromApp("app")).toBe(true);
    expect(isFromApp("app?reference=x")).toBe(true);
    expect(isFromApp(undefined)).toBe(false);
  });
});

describe("ChurchShop : grille et filtres", () => {
  const initial = { items: [card(), card({ id: "p2", title: "Le CD", category: "MUSIC", available: false, priceMin: 3000, priceMax: 4000 })], total: 2, page: 1, limit: 12 };

  it("affiche prix, « à partir de » et « Épuisé », avec lien vers la fiche", () => {
    render(<ChurchShop slug="eglise-source" initial={initial} />);
    expect(screen.getByRole("link", { name: /Le livre de la grâce/ }).getAttribute("href")).toBe("/boutique/produit/p1");
    expect(screen.getByText(/^À partir de 3\s?000\sFCFA$/)).toBeTruthy();
    expect(screen.getByText("Épuisé")).toBeTruthy();
    expect(api).not.toHaveBeenCalled();
  });

  it("filtre par catégorie puis recherche : relit l'API depuis la première page", async () => {
    api.mockResolvedValue({ items: [card({ id: "p2", title: "Le CD", category: "MUSIC" })], total: 1, page: 1, limit: 12 });
    render(<ChurchShop slug="eglise-source" initial={initial} />);
    fireEvent.click(screen.getByRole("button", { name: "Musique" }));
    await waitFor(() => expect(api).toHaveBeenCalledWith("shop/organizations/eglise-source/products?category=MUSIC&page=1&limit=12", expect.anything()));
    expect(screen.getByRole("button", { name: "Musique" }).getAttribute("aria-pressed")).toBe("true");
    fireEvent.change(screen.getByRole("searchbox"), { target: { value: "cd" } });
    await waitFor(() => expect(api).toHaveBeenCalledWith("shop/organizations/eglise-source/products?category=MUSIC&q=cd&page=1&limit=12", expect.anything()));
    await screen.findByRole("heading", { name: "Le CD" });
    expect(screen.getAllByRole("heading")).toHaveLength(1);
  });

  it("« Voir plus » ajoute la page suivante", async () => {
    api.mockResolvedValue({ items: [card({ id: "p3", title: "Le troisième" })], total: 3, page: 2, limit: 12 });
    render(<ChurchShop slug="eglise-source" initial={{ ...initial, total: 3 }} />);
    fireEvent.click(screen.getByRole("button", { name: "Voir plus" }));
    await screen.findByRole("heading", { name: "Le troisième" });
    expect(api).toHaveBeenCalledWith("shop/organizations/eglise-source/products?page=2&limit=12", expect.anything());
    expect(screen.getByRole("heading", { name: "Le CD" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Voir plus" })).toBeNull();
  });

  it("aucun résultat", async () => {
    api.mockResolvedValue({ items: [], total: 0, page: 1, limit: 12 });
    render(<ChurchShop slug="eglise-source" initial={initial} />);
    fireEvent.change(screen.getByRole("searchbox"), { target: { value: "zzz" } });
    await screen.findByText("Aucun produit ne correspond.");
  });
});

describe("ProductView : choix et devis", () => {
  const quoteApi = (patch: Record<string, unknown> = {}) =>
    api.mockImplementation((path: string) => (path.startsWith("shop/quote") ? Promise.resolve(quoteOf(patch)) : Promise.resolve(order())));

  it("préselectionne la première variante et branche, devis avec frais et total", async () => {
    quoteApi();
    render(<ProductView product={product()} />);
    await screen.findByText("Frais de service");
    expect(api).toHaveBeenCalledWith("shop/quote?variantId=v1&branchId=b1&quantity=1", expect.anything());
    expect(screen.getByText(/couvrent le paiement mobile/)).toBeTruthy();
    expect(screen.getByRole("button", { name: /^Acheter · 5\s?250\sFCFA/ })).toBeTruthy();
    // La variante épuisée n'est pas choisissable
    expect((screen.getByRole("radio", { name: /Collector/ }) as HTMLButtonElement).disabled).toBe(true);
  });

  it("changer de variante limite les branches ; la quantité ne dépasse pas le stock", async () => {
    quoteApi({ variantId: "v2" });
    render(<ProductView product={product()} />);
    const select = screen.getByRole("combobox") as HTMLSelectElement;
    expect(within(select).getAllByRole("option")).toHaveLength(1); // Broché : Cocody seulement
    fireEvent.click(screen.getByRole("radio", { name: /Relié/ }));
    expect(within(select).getAllByRole("option")).toHaveLength(2);
    fireEvent.change(select, { target: { value: "b2" } });
    const qty = screen.getByRole("textbox", { name: "Quantité" }) as HTMLInputElement;
    fireEvent.change(qty, { target: { value: "99" } });
    expect(qty.value).toBe("5");
    expect((screen.getByRole("button", { name: "Une de plus" }) as HTMLButtonElement).disabled).toBe(true);
    await waitFor(() => expect(api).toHaveBeenCalledWith("shop/quote?variantId=v2&branchId=b2&quantity=5", expect.anything()));
  });

  it("frais de l'opérateur à la charge du payeur : pas de frais de service, mention dédiée", async () => {
    quoteApi({ providerFeesPaidByPayer: true, serviceFee: 0, total: 5000 });
    render(<ProductView product={product()} />);
    await screen.findByText(/frais de l'opérateur de paiement/);
    expect(screen.queryByText("Frais de service")).toBeNull();
  });

  it("acheter crée la commande puis redirige vers FineoPay", async () => {
    quoteApi();
    render(<ProductView product={product()} />);
    await screen.findByText("Frais de service");
    fireEvent.click(screen.getByRole("button", { name: "Une de plus" }));
    fireEvent.click(screen.getByRole("button", { name: /^Acheter/ }));
    await waitFor(() => expect(assign).toHaveBeenCalledWith("https://pay.fineopay.test/c/1"));
    expect(api).toHaveBeenCalledWith("shop/orders", { method: "POST", auth: true, body: { variantId: "v1", branchId: "b1", quantity: 2, client: "web" } });
  });

  it("un visiteur est envoyé se connecter, sans créer de commande", async () => {
    session.status = "guest";
    quoteApi();
    render(<ProductView product={product()} />);
    fireEvent.click(screen.getByRole("button", { name: /^Acheter/ }));
    expect(push).toHaveBeenCalledWith("/connexion?next=%2Fboutique%2Fproduit%2Fp1");
    expect(api).not.toHaveBeenCalledWith("shop/orders", expect.anything());
  });

  it("une erreur de l'API (stock) est affichée et on reste sur la page", async () => {
    api.mockImplementation((path: string) =>
      path.startsWith("shop/quote") ? Promise.resolve(quoteOf()) : Promise.reject(Object.assign(new Error("Stock insuffisant dans cette branche."), { name: "ApiError" })),
    );
    render(<ProductView product={product()} />);
    await screen.findByText("Frais de service");
    fireEvent.click(screen.getByRole("button", { name: /^Acheter/ }));
    await screen.findByRole("alert");
    expect(assign).not.toHaveBeenCalled();
  });

  it("produit épuisé : bouton désactivé ; enseignements et séries liés", () => {
    render(<ProductView product={product({ available: false, variants: product().variants.map((v) => ({ ...v, available: false })), branches: [] })} />);
    expect(screen.getByText("Ce produit est épuisé pour le moment.")).toBeTruthy();
    expect((screen.getByRole("button", { name: "Acheter" }) as HTMLButtonElement).disabled).toBe(true);
    expect(screen.getByRole("link", { name: "La grâce suffit" }).getAttribute("href")).toBe("/t/t1");
    expect(screen.getByRole("link", { name: "Grandir" }).getAttribute("href")).toBe("/serie/s1");
  });
});

describe("ShopResult : retour du paiement", () => {
  it("attend, puis « Commande payée » avec code en grand, QR, branche et adresse", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    api.mockResolvedValueOnce(order()).mockResolvedValue(paid());
    const { container } = render(<ShopResult id="pay1" fromApp={false} />);
    await screen.findByText("Nous attendons la confirmation du paiement");
    await act(async () => {
      await vi.advanceTimersByTimeAsync(3100);
    });
    await screen.findByText("Commande payée");
    expect(screen.getByText("K7M2QX")).toBeTruthy();
    expect(container.querySelector("svg title")?.textContent).toBe("QR code de retrait");
    expect(container.querySelector("svg[role=img] path")).toBeTruthy();
    expect(screen.getByText("CMD-0001")).toBeTruthy();
    expect(screen.getByText(/Rue des Jardins/)).toBeTruthy();
    expect(screen.getByText(/présentez|Présentez/)).toBeTruthy();
    expect(api).toHaveBeenCalledWith("shop/orders/pay1", expect.objectContaining({ auth: true }));
    expect(screen.getByRole("link", { name: "Mes achats" }).getAttribute("href")).toBe("/bibliotheque?onglet=achats");
  });

  it("annulée ou expirée : « Réessayer » vers le produit", async () => {
    api.mockResolvedValue(order({ status: "EXPIRED", checkoutUrl: null }));
    render(<ShopResult id="pay1" fromApp={false} />);
    await screen.findByText("Le paiement n'a pas abouti");
    expect(screen.getByRole("link", { name: "Réessayer" }).getAttribute("href")).toBe("/boutique/produit/p1");
  });

  it("depuis l'app : « Revenir dans l'application » (lien profond), sans interroger l'API", () => {
    render(<ShopResult id="pay1" fromApp />);
    expect(screen.getByRole("link", { name: "Revenir dans l'application" }).getAttribute("href")).toBe("eclesify://app/shop-return/pay1");
    expect(api).not.toHaveBeenCalled();
  });

  it("invite un visiteur à se connecter", () => {
    session.status = "guest";
    render(<ShopResult id="pay1" fromApp={false} />);
    expect(screen.getByRole("link", { name: "Se connecter" }).getAttribute("href")).toBe("/connexion?next=%2Fboutique%2Fretour%2Fpay1");
  });

  it("en anglais", async () => {
    setTestLocale("en");
    api.mockResolvedValue(paid());
    render(<ShopResult id="pay1" fromApp={false} />);
    await screen.findByText("Order paid");
    expect(screen.getByText("Pickup code")).toBeTruthy();
  });
});

describe("MyOrders : mes achats", () => {
  const signIn = <p>connexion requise</p>;

  it("liste les commandes, statuts lisibles, détail avec code et QR pour la commande à retirer", async () => {
    api.mockResolvedValue({ items: [paid(), order({ id: "o2", number: "CMD-0002", status: "PICKED_UP", checkoutUrl: null }), order({ id: "o3", number: "CMD-0003", status: "CANCELLED", checkoutUrl: null })], nextCursor: null });
    const { container } = render(<MyOrders signIn={signIn} />);
    await screen.findByText("K7M2QX");
    expect(api).toHaveBeenCalledWith("me/shop/orders?limit=20", expect.objectContaining({ auth: true }));
    expect(container.querySelector("svg[role=img]")).toBeTruthy();
    expect(screen.getByText(/Payée, à retirer/)).toBeTruthy();
    expect(screen.getByText(/Retirée/)).toBeTruthy();
    expect(screen.getByText(/Annulée/)).toBeTruthy();
    // Ouvrir une commande retirée referme l'autre : plus aucun code affiché
    fireEvent.click(screen.getAllByRole("button", { expanded: false })[0]);
    expect(screen.getAllByText("CMD-0002").length).toBeGreaterThan(0);
    expect(screen.queryByText("K7M2QX")).toBeNull();
    expect(container.querySelector("svg[role=img]")).toBeNull();
  });

  it("pagination par curseur", async () => {
    api.mockResolvedValueOnce({ items: [order({ status: "CANCELLED", checkoutUrl: null })], nextCursor: "c1" }).mockResolvedValueOnce({ items: [order({ id: "o9", number: "CMD-0009", status: "EXPIRED", checkoutUrl: null })], nextCursor: null });
    render(<MyOrders signIn={signIn} />);
    fireEvent.click(await screen.findByRole("button", { name: "Voir plus" }));
    await waitFor(() => expect(api).toHaveBeenCalledWith("me/shop/orders?limit=20&cursor=c1", expect.anything()));
    await waitFor(() => expect(screen.getAllByText(/Expirée/).length).toBe(1));
    expect(screen.queryByRole("button", { name: "Voir plus" })).toBeNull();
  });

  it("vide, et visiteur invité à se connecter", async () => {
    api.mockResolvedValue({ items: [], nextCursor: null });
    render(<MyOrders signIn={signIn} />);
    await screen.findByText("Aucun achat pour le moment");
    cleanup();
    session.status = "guest";
    render(<MyOrders signIn={signIn} />);
    expect(screen.getByText("connexion requise")).toBeTruthy();
  });

  it("paiement en attente : propose de finaliser", async () => {
    api.mockResolvedValue({ items: [order()], nextCursor: null });
    render(<MyOrders signIn={signIn} />);
    fireEvent.click(await screen.findByRole("button", { expanded: false }));
    expect(screen.getByRole("link", { name: "Finaliser le paiement" }).getAttribute("href")).toBe("https://pay.fineopay.test/c/1");
  });
});

describe("TeachingBookCard", () => {
  it("un produit lié : « Le livre de ce message — prix » vers la fiche", () => {
    render(<TeachingBookCard products={[card()]} />);
    const link = screen.getByRole("link", { name: /Le livre de ce message — 5\s?000\sFCFA/ });
    expect(link.getAttribute("href")).toBe("/boutique/produit/p1");
  });
  it("plusieurs produits : « Voir la boutique » de l'église", () => {
    render(<TeachingBookCard products={[card(), card({ id: "p2" })]} />);
    expect(screen.getByRole("link", { name: /Voir la boutique/ }).getAttribute("href")).toBe("/e/eglise-source#boutique");
  });
  it("aucun produit : rien", () => {
    const { container } = render(<TeachingBookCard products={[]} />);
    expect(container.textContent).toBe("");
  });
});
