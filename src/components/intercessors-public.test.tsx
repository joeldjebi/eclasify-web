// @vitest-environment jsdom
/** Annuaire public : carte, témoignages paginés, signalement. L'API est simulée. */
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { PublicIntercessor } from "@/lib/intercession";
import { IntercessorCard } from "./intercession/IntercessorCard";
import { PublicTestimonies } from "./intercession/PublicTestimonies";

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
vi.mock("@/lib/client/toast", async (orig) => ({ ...(await orig<typeof import("@/lib/client/toast")>()), toast: vi.fn() }));

beforeEach(() => {
  session.status = "authenticated";
  api.mockReset();
});
afterEach(cleanup);

const card: PublicIntercessor = {
  id: "i1", displayName: "Awa Koné", photoUrl: null, bio: "Je prie chaque jour", organization: { id: "o1", name: "Église Source de Vie", slug: "esv" },
  country: { iso2: "CI", name: "Côte d’Ivoire" }, since: "2026-10-05T00:00:00Z", stats: { requestsCarried: 12, answered: 4, attendanceRate: 88 },
};

describe("annuaire des intercesseurs", () => {
  it("carte : lien vers le profil, église, stats", () => {
    render(<IntercessorCard i={card} />);
    expect(screen.getByRole("link").getAttribute("href")).toBe("/intercesseurs/i1");
    expect(screen.getByText("AK")).toBeTruthy();
    expect(screen.getByText(/12 sujets portés · 4 exaucés · Assiduité 88 %/)).toBeTruthy();
    expect(screen.getByText(/Église Source de Vie/)).toBeTruthy();
  });

  it("témoignages : pagination par curseur et signalement si connecté", async () => {
    api.mockResolvedValueOnce({ items: [{ id: "t2", text: "Second témoignage", displayName: "Un fidèle", createdAt: "2026-12-01T00:00:00Z" }], nextCursor: null }).mockResolvedValueOnce({ reported: true });
    render(<PublicTestimonies intercessorId="i1" initial={[{ id: "t1", text: "Premier témoignage", displayName: "Marie", createdAt: "2026-12-02T00:00:00Z" }]} nextCursor="c1" />);
    fireEvent.click(screen.getByRole("button", { name: "Voir plus" }));
    await screen.findByText("Second témoignage");
    expect(api.mock.calls[0][0]).toBe("intercessors/i1/testimonies?limit=10&cursor=c1");
    fireEvent.click(screen.getAllByRole("button", { name: "Signaler" })[0]);
    await waitFor(() => expect(api.mock.calls[1][0]).toBe("prayer-testimonies/t1/report"));
  });

  it("note vocale et vidéo : lecteurs à la place du texte ; fichier en préparation annoncé", () => {
    const media = (id: string, format: "VOICE" | "VIDEO", url: string | null) => ({ id, format, status: url ? ("READY" as const) : ("PROCESSING" as const), durationSec: 42, url });
    render(
      <PublicTestimonies
        intercessorId="i1"
        initial={[
          { id: "v1", text: "", format: "VOICE", media: media("m1", "VOICE", "https://cdn.test/v.m4a"), displayName: "Marie", createdAt: "2026-12-02T00:00:00Z" },
          { id: "v2", text: "", format: "VIDEO", media: media("m2", "VIDEO", "https://cdn.test/v.mp4"), displayName: "Paul", createdAt: "2026-12-02T00:00:00Z" },
          { id: "v3", text: "", format: "VOICE", media: media("m3", "VOICE", null), displayName: "Rose", createdAt: "2026-12-02T00:00:00Z" },
        ]}
        nextCursor={null}
      />,
    );
    expect(screen.getAllByTestId("voice-player")).toHaveLength(1);
    expect(screen.getAllByTestId("video-card")).toHaveLength(1);
    expect(screen.getByTestId("testimony-media-pending")).toBeTruthy();
  });

  it("invité : pas de bouton « Signaler »", () => {
    session.status = "guest";
    render(<PublicTestimonies intercessorId="i1" initial={[{ id: "t1", text: "Premier témoignage", displayName: "Marie", createdAt: "2026-12-02T00:00:00Z" }]} nextCursor={null} />);
    expect(screen.queryByRole("button", { name: "Signaler" })).toBeNull();
  });
});
