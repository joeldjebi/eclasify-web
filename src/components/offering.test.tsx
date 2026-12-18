// @vitest-environment jsdom
/** Offrandes aux intercesseurs, portefeuille, identité et retraits : l'API est simulée (aucun appel réseau). */
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Wallet, WithdrawalView } from "@/lib/offering";
import type { MyPrayer, PrayerIntercessor } from "@/lib/prayer";
import { OfferingFlow } from "./offering/OfferingFlow";
import { OfferingResult } from "./offering/OfferingResult";
import { WalletPanel } from "./intercession/WalletPanel";
import { MyPrayers } from "./prayer/MyPrayers";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn(), back: vi.fn() }), usePathname: () => "/" }));
vi.mock("next/link", () => ({
  default: ({ href, children, ...rest }: { href: string; children: React.ReactNode; prefetch?: boolean }) => (
    <a href={href} {...{ ...rest, prefetch: undefined }}>
      {children}
    </a>
  ),
}));
const session = { status: "authenticated" as "authenticated" | "guest", me: null };
vi.mock("@/lib/client/hooks", async (orig) => ({ ...(await orig<typeof import("@/lib/client/hooks")>()), useSession: () => session }));
const api = vi.fn();
vi.mock("@/lib/client/session", async (orig) => ({ ...(await orig<typeof import("@/lib/client/session")>()), api: (...a: unknown[]) => api(...a) }));
const toast = vi.fn();
vi.mock("@/lib/client/toast", async (orig) => ({ ...(await orig<typeof import("@/lib/client/toast")>()), toast: (...a: unknown[]) => toast(...a) }));

const assign = vi.fn();
beforeEach(() => {
  URL.createObjectURL = () => "blob:selfie";
  URL.revokeObjectURL = () => undefined;
  session.status = "authenticated";
  api.mockReset();
  toast.mockReset();
  assign.mockReset();
  Object.defineProperty(window, "location", { value: { assign }, writable: true });
});
afterEach(cleanup);

const route = (routes: Record<string, unknown>) =>
  api.mockImplementation(async (path: string, init?: { method?: string }) => {
    const key = `${init?.method ?? "GET"} ${path.split("?")[0]}`;
    const r = routes[key];
    if (r === undefined) throw new Error(`appel inattendu ${key}`);
    if (r instanceof Error) throw r;
    return typeof r === "function" ? (r as () => unknown)() : r;
  });
const call = (path: string, method: string) => api.mock.calls.find((c) => String(c[0]).split("?")[0] === path && ((c[1] as { method?: string })?.method ?? "GET") === method);

const inter = (patch: Partial<PrayerIntercessor> = {}): PrayerIntercessor => ({
  id: "11111111-1111-4111-8111-111111111111", displayName: "Awa Koné", photoUrl: null, organizationName: null, timezone: "Africa/Abidjan", mode: "ONCE", days: 1, times: ["20:00"], note: null,
  status: "COMPLETED", inactive: false, checkIns: 1, lastCheckInAt: null, createdAt: "2026-12-15T10:00:00Z", ...patch,
});
const request = (patch: Partial<MyPrayer> = {}): MyPrayer => ({
  id: "22222222-2222-4222-8222-222222222222", organization: null, toIntercessors: true, intercessors: [inter()], need: null, text: "Priez pour ma mère", visibility: "PASTOR_ONLY", anonymous: false,
  contactMe: false, contactChannel: null, status: "ANSWERED", prayedCount: 1, lastPrayedAt: null, answeredAt: "2026-12-20T10:00:00Z", closedAt: null, createdAt: "2026-12-10T10:00:00Z", wallPost: null, ...patch,
});
const TESTIMONY = { id: "t1", text: "Dieu a guéri", anonymous: false, thanksNote: null, publicConsent: false, status: null, rejectionReason: null, hidden: false, createdAt: "2026-12-20T10:00:00Z", updatedAt: "2026-12-20T10:00:00Z" };

describe("offrande : éligibilité dans « Ils prient pour vous »", () => {
  it("canOffer : bouton « Faire une offrande » et total déjà donné", async () => {
    api.mockResolvedValue({ items: [request({ testimony: TESTIMONY, intercessors: [inter({ canOffer: true, offeredTotal: 1000 })] })], nextCursor: null });
    render(<MyPrayers />);
    const link = await screen.findByRole("link", { name: "Faire une offrande" });
    expect(link.getAttribute("href")).toBe("/offrande/22222222-2222-4222-8222-222222222222/11111111-1111-4111-8111-111111111111");
    expect(screen.getByText(/Déjà donné : 1.000 FCFA/)).toBeTruthy();
  });

  it("exaucée sans témoignage : invite à écrire le témoignage, pas de bouton", async () => {
    api.mockResolvedValue({ items: [request({ testimony: null, intercessors: [inter({ canOffer: false })] })], nextCursor: null });
    render(<MyPrayers />);
    expect(await screen.findByText(/Écrivez votre témoignage pour pouvoir faire une offrande/)).toBeTruthy();
    expect(screen.queryByRole("link", { name: "Faire une offrande" })).toBeNull();
  });
});

const R = "22222222-2222-4222-8222-222222222222";
const I = "11111111-1111-4111-8111-111111111111";
const quoteOf = (price: number) => ({
  intercessorId: I, price, serviceFee: Math.ceil(price * 0.05), serviceFeeRate: 5, total: price + Math.ceil(price * 0.05), net: price, feeBearer: "PAYER", providerFeesPaidByPayer: false,
  minAmount: 100, maxAmount: 1_000_000, currency: "XOF", currencySymbol: "FCFA", currencyDecimals: 0,
});

describe("parcours de l'offrande", () => {
  it("devis (montant, frais, total) puis création et redirection vers le paiement", async () => {
    route({
      [`GET me/prayer-requests/${R}`]: request({ intercessors: [inter({ canOffer: true })] }),
      [`GET me/prayer-requests/${R}/offering-quote`]: () => quoteOf(1000),
      [`POST me/prayer-requests/${R}/offerings`]: { id: "o1", paymentUrl: "https://pay.example/o1", status: "INITIATED" },
    });
    render(<OfferingFlow requestId={R} intercessorId={I} />);
    expect(await screen.findByText(/Une offrande est un remerciement libre, jamais une condition/)).toBeTruthy();
    const dl = await screen.findByLabelText("Détail de l’offrande");
    expect(within(dl).getByText(/^50\sFCFA$/)).toBeTruthy();
    expect(within(dl).getByText(/1.050 FCFA/)).toBeTruthy();
    fireEvent.change(screen.getByLabelText(/Un mot pour l’intercesseur/), { target: { value: "Merci" } });
    fireEvent.click(screen.getByLabelText(/Rester anonyme/));
    fireEvent.click(screen.getByRole("button", { name: /Offrir.*050.*FCFA/ }));
    await waitFor(() => expect(assign).toHaveBeenCalledWith("https://pay.example/o1"));
    expect((call(`me/prayer-requests/${R}/offerings`, "POST")![1] as { body: unknown }).body).toEqual({ intercessorId: I, amount: 1000, anonymous: true, message: "Merci", client: "web" });
  });

  it("offrande impossible (canOffer faux) : message sobre, aucun paiement", async () => {
    route({ [`GET me/prayer-requests/${R}`]: request({ testimony: null, intercessors: [inter({ canOffer: false })] }) });
    render(<OfferingFlow requestId={R} intercessorId={I} />);
    expect(await screen.findByText("Offrande indisponible")).toBeTruthy();
    expect(screen.queryByRole("button", { name: /Offrir/ })).toBeNull();
  });

  it("page de retour : succès avec reçu", async () => {
    route({
      "GET me/offerings/o1": { id: "o1", status: "SUCCEEDED", amount: 1000, serviceFee: 50, total: 1050, currencySymbol: "FCFA", reference: "R1", receiptNumber: "REC-1", createdAt: "2026-12-21T10:00:00Z", paidAt: "2026-12-21T10:01:00Z", intercessor: { id: I, displayName: "Awa Koné", photoUrl: null }, prayerRequestId: R },
    });
    render(<OfferingResult id="o1" fromApp={false} />);
    expect(await screen.findByText("Merci pour votre offrande")).toBeTruthy();
    expect(screen.getByText("REC-1")).toBeTruthy();
    expect(screen.getByRole("link", { name: "Mes offrandes" }).getAttribute("href")).toBe("/profil/offrandes");
  });

  it("page de retour : paiement échoué, possibilité de réessayer", async () => {
    route({ "GET me/offerings/o1": { id: "o1", status: "FAILED", amount: 1000, currencySymbol: "FCFA", intercessor: { id: I, displayName: "Awa Koné", photoUrl: null }, prayerRequestId: R, createdAt: "2026-12-21T10:00:00Z" } });
    render(<OfferingResult id="o1" fromApp={false} />);
    expect(await screen.findByText("L’offrande n’a pas abouti")).toBeTruthy();
    expect(screen.getByRole("link", { name: "Réessayer" }).getAttribute("href")).toBe(`/offrande/${R}/${I}`);
  });
});

const wallet = (patch: Partial<Wallet> = {}): Wallet => ({
  currency: "XOF", currencySymbol: "FCFA", currencyDecimals: 0, balance: 5000, available: 4000, pending: 1000, totalReceived: 9000, minWithdrawalAmount: 1000, withdrawalFeeRate: 2,
  kycStatus: null, kycNote: null, canWithdraw: false, withdrawBlock: "KYC_REQUIRED", hasActiveWithdrawal: false,
  offerings: { items: [{ id: "f1", amount: 1000, date: "2026-12-21T10:00:00Z", from: "Marie", message: "Merci pour vos prières", subject: { requestId: R, need: { slug: "sante", label: "Santé" }, removed: false } }], nextCursor: null },
  withdrawals: [], ...patch,
});

describe("portefeuille de l'intercesseur", () => {
  it("solde, offrandes reçues, retrait bloqué tant que l'identité n'est pas vérifiée", async () => {
    route({ "GET me/intercessor/wallet": wallet() });
    render(<WalletPanel />);
    expect(await screen.findByText("Merci pour vos prières", { exact: false })).toBeTruthy();
    expect(screen.getByText(/Marie/)).toBeTruthy();
    expect(screen.getByText("Vérifiez votre identité pour pouvoir retirer.")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Demander un retrait" })).toBeNull();
  });

  it("identité : envoi multipart avec le selfie, après contrôle du type et de la taille", async () => {
    route({ "GET me/intercessor/wallet": wallet(), "POST me/intercessor/kyc": { status: "PENDING" } });
    render(<WalletPanel />);
    fireEvent.click(await screen.findByRole("button", { name: "Vérifier mon identité" }));
    const file = screen.getByLabelText("Selfie") as HTMLInputElement;
    expect(file.getAttribute("capture")).toBe("user");
    expect(file.getAttribute("accept")).toContain("image/jpeg");
    fireEvent.change(screen.getByLabelText("Nom et prénoms"), { target: { value: "Awa Koné" } });
    fireEvent.change(screen.getByLabelText("Numéro de la pièce"), { target: { value: "CI0012345" } });
    fireEvent.click(screen.getByRole("button", { name: "Envoyer" }));
    expect(screen.getByRole("alert").textContent).toMatch(/Ajoutez votre selfie/);
    fireEvent.change(file, { target: { files: [new File(["x"], "doc.pdf", { type: "application/pdf" })] } });
    fireEvent.click(screen.getByRole("button", { name: "Envoyer" }));
    expect(screen.getByRole("alert").textContent).toMatch(/JPEG, PNG ou WebP/);
    const big = new File(["x"], "big.jpg", { type: "image/jpeg" });
    Object.defineProperty(big, "size", { value: 6 * 1024 * 1024 });
    fireEvent.change(file, { target: { files: [big] } });
    fireEvent.click(screen.getByRole("button", { name: "Envoyer" }));
    expect(screen.getByRole("alert").textContent).toMatch(/5 Mo/);
    expect(call("me/intercessor/kyc", "POST")).toBeUndefined();
    fireEvent.change(file, { target: { files: [new File(["x"], "me.jpg", { type: "image/jpeg" })] } });
    fireEvent.click(screen.getByRole("button", { name: "Envoyer" }));
    await screen.findByText("Identité en attente de validation par Eclesify.");
    const body = (call("me/intercessor/kyc", "POST")![1] as { body: FormData }).body;
    expect(body.get("fullName")).toBe("Awa Koné");
    expect(body.get("idNumber")).toBe("CI0012345");
    expect((body.get("selfie") as File).name).toBe("me.jpg");
  });

  it("identité refusée : motif affiché", async () => {
    route({ "GET me/intercessor/wallet": wallet({ kycStatus: "REJECTED", kycNote: "Photo floue" }) });
    render(<WalletPanel />);
    expect(await screen.findByText("Motif : Photo floue")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Vérifier mon identité" })).toBeTruthy();
  });

  it("retrait : devis des frais, validation du numéro, création puis annulation tant que demandé", async () => {
    const pendingW: WithdrawalView = { id: "w1", status: "REQUESTED", amount: 2000, feeRate: 2, feeAmount: 40, netAmount: 1960, operator: "Wave", destination: "+22507••••00", reason: null, createdAt: "2026-12-22T10:00:00Z", paidAt: null };
    let created = false;
    route({
      "GET me/intercessor/wallet": () => (created ? wallet({ kycStatus: "VERIFIED", canWithdraw: false, hasActiveWithdrawal: true, withdrawals: [pendingW] }) : wallet({ kycStatus: "VERIFIED", canWithdraw: true, withdrawBlock: null })),
      "GET me/intercessor/withdrawals/quote": { currency: "XOF", currencySymbol: "FCFA", amount: 2000, feeRate: 2, fee: 40, net: 1960, available: 4000, minWithdrawalAmount: 1000, withdrawBlock: null },
      "POST me/intercessor/withdrawals": () => ((created = true), pendingW),
      "DELETE me/intercessor/withdrawals/w1": { cancelled: true },
    });
    render(<WalletPanel />);
    expect(await screen.findByText(/validés manuellement par Eclesify/)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Demander un retrait" }));
    fireEvent.change(screen.getByLabelText(/Montant/), { target: { value: "2000" } });
    const q = await screen.findByLabelText("Frais de retrait");
    expect(within(q).getByText(/1.960 FCFA/)).toBeTruthy();
    fireEvent.change(screen.getByLabelText("Numéro Mobile Money"), { target: { value: "0700000000" } });
    fireEvent.change(screen.getByLabelText("Opérateur"), { target: { value: "Wave" } });
    fireEvent.click(screen.getByRole("button", { name: "Confirmer la demande" }));
    expect(screen.getByRole("alert").textContent).toMatch(/commencer par \+/);
    expect(call("me/intercessor/withdrawals", "POST")).toBeUndefined();
    fireEvent.change(screen.getByLabelText("Numéro Mobile Money"), { target: { value: "+225 07 00 00 00 00" } });
    fireEvent.click(screen.getByRole("button", { name: "Confirmer la demande" }));
    await screen.findByText("Demandé");
    expect((call("me/intercessor/withdrawals", "POST")![1] as { body: unknown }).body).toEqual({ amount: 2000, phone: "+2250700000000", operator: "Wave" });
    expect(screen.getByText("Une demande de retrait est déjà en cours.")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Annuler" }));
    await waitFor(() => expect(call("me/intercessor/withdrawals/w1", "DELETE")).toBeTruthy());
  });
});
