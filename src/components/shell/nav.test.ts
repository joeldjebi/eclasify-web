// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { scrollToTopIfCurrent } from "./nav";

describe("rubrique déjà ouverte : retour en haut", () => {
  afterEach(() => vi.restoreAllMocks());
  const click = (extra: Partial<MouseEvent> = {}) => ({ preventDefault: vi.fn(), button: 0, ...extra });

  it("« Accueil » sur l'accueil : pas de navigation, défilement doux vers le haut", () => {
    const scroll = vi.spyOn(window, "scrollTo").mockImplementation(() => undefined);
    const e = click();
    expect(scrollToTopIfCurrent(e, "/accueil", "/accueil")).toBe(true);
    expect(e.preventDefault).toHaveBeenCalled();
    expect(scroll).toHaveBeenCalledWith({ top: 0, behavior: "smooth" });
  });

  it("autre page, sous-page ou clic modifié : lien normal", () => {
    const scroll = vi.spyOn(window, "scrollTo").mockImplementation(() => undefined);
    for (const [e, path] of [
      [click(), "/explorer"],
      [click(), "/accueil/x"],
      [click({ metaKey: true }), "/accueil"],
      [click({ button: 1 }), "/accueil"],
    ] as const) {
      expect(scrollToTopIfCurrent(e, path, "/accueil")).toBe(false);
      expect(e.preventDefault).not.toHaveBeenCalled();
    }
    expect(scroll).not.toHaveBeenCalled();
  });
});
