// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { LikeButton, ShareButton } from "./Engagement";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn() }),
  usePathname: () => "/t/1",
}));

const api = vi.fn();
vi.mock("@/lib/client/session", async (orig) => ({
  ...(await orig<typeof import("@/lib/client/session")>()),
  api: (...args: unknown[]) => api(...args),
}));

afterEach(cleanup);

describe("pastilles d'action (icône + compteur)", () => {
  it("J'aime : compteur compact visible, nom accessible complet, pas de libellé visible", () => {
    render(<LikeButton teachingId="t1" liked count={1250} />);
    const btn = screen.getByRole("button", { name: "J’aime, 1,3 k J’aime" });
    expect(btn.getAttribute("aria-pressed")).toBe("true");
    expect(btn.getAttribute("title")).toBeTruthy();
    expect(btn.textContent).toBe("1,3 k");
  });

  it("J'aime à 0 : icône seule", () => {
    render(<LikeButton teachingId="t1" liked={false} count={0} />);
    const btn = screen.getByRole("button", { name: "J’aime" });
    expect(btn.textContent).toBe("");
    expect(btn.getAttribute("aria-pressed")).toBe("false");
  });

  it("Partager : icône seule à 0, singulier et pluriel ensuite", () => {
    const { rerender } = render(<ShareButton teachingId="t1" title="La croix" count={0} />);
    let btn = screen.getByRole("button", { name: "Partager" });
    expect(btn.textContent).toBe("");
    expect(btn.getAttribute("title")).toBe("Partager");
    rerender(<ShareButton teachingId="t1" title="La croix" count={1} />);
    expect(screen.getByRole("button", { name: "Partager, 1 partage" }).textContent).toBe("1");
    rerender(<ShareButton teachingId="t1" title="La croix" count={12} />);
    btn = screen.getByRole("button", { name: "Partager, 12 partages" });
    expect(btn.textContent).toBe("12");
  });

  it("Partager : signale chaque lien créé (compteur optimiste), pas en cas d'échec", async () => {
    const onShared = vi.fn();
    Object.assign(navigator, { clipboard: { writeText: vi.fn().mockResolvedValue(undefined) } });
    api.mockResolvedValueOnce({ url: "https://eclesify.com/s/abc" });
    render(<ShareButton teachingId="t1" title="La croix" count={2} onShared={onShared} />);
    fireEvent.click(screen.getByRole("button", { name: "Partager, 2 partages" }));
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: /Copier le lien/ }));
    });
    expect(api).toHaveBeenCalledWith("catalog/teachings/t1/shares", expect.objectContaining({ method: "POST" }));
    expect(onShared).toHaveBeenCalledTimes(1);

    api.mockRejectedValueOnce(new Error("hors ligne"));
    fireEvent.click(screen.getByRole("button", { name: "Partager, 2 partages" }));
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: /Copier le lien/ }));
    });
    expect(onShared).toHaveBeenCalledTimes(1);
  });

  it("Partager une série : bouton avec texte, lien de série créé, texte partagé adapté", async () => {
    const share = vi.fn().mockResolvedValue(undefined);
    Object.assign(navigator, { share });
    api.mockResolvedValueOnce({ url: "https://eclesify.com/s/ser1" });
    render(<ShareButton seriesId="s1" seriesKind="series" title="La foi" labelled />);
    const btn = screen.getByRole("button", { name: "Partager" });
    expect(btn.textContent).toContain("Partager");
    fireEvent.click(btn);
    expect(screen.getByText("Partager cette série")).toBeTruthy();
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: /Autres applications/ }));
    });
    expect(api).toHaveBeenCalledWith("catalog/series/s1/shares", expect.objectContaining({ method: "POST" }));
    expect(share).toHaveBeenCalledWith({ title: "La foi", text: "Découvrez la série « La foi » sur Eclesify", url: "https://eclesify.com/s/ser1" });
  });

  it("Partager un podcast : titre et texte propres au podcast", () => {
    render(<ShareButton seriesId="s2" seriesKind="podcast" title="Matin" labelled />);
    fireEvent.click(screen.getByRole("button", { name: "Partager" }));
    expect(screen.getByText("Partager ce podcast")).toBeTruthy();
  });
});
