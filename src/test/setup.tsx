/**
 * Mise en place commune des tests : français par défaut, et tout `render` de Testing Library
 * enveloppé dans le fournisseur next-intl (langue choisie avec `setTestLocale`).
 */
import { afterEach, vi } from "vitest";
import { IntlWrapper, setTestLocale } from "./intl";

setTestLocale("fr");
afterEach(() => setTestLocale("fr"));

vi.mock("@testing-library/react", async (importOriginal) => {
  const mod = await importOriginal<typeof import("@testing-library/react")>();
  return {
    ...mod,
    render: ((ui: React.ReactElement, options?: Parameters<typeof mod.render>[1]) =>
      mod.render(ui, { wrapper: IntlWrapper, ...options })) as typeof mod.render,
  };
});
