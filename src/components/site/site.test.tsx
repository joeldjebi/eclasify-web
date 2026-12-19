// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { setTestLocale } from "@/test/intl";
import { StoreButtons } from "../StoreButtons";
import { SiteFooter } from "./SiteFooter";
import { SiteHeader } from "./SiteHeader";

vi.mock("next/link", () => ({
  default: ({ href, children, ...rest }: { href: string; children: React.ReactNode; prefetch?: boolean }) => (
    <a href={href} {...{ ...rest, prefetch: undefined }}>
      {children}
    </a>
  ),
}));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }), usePathname: () => "/" }));

afterEach(cleanup);

describe("en-tête et pied de page de la landing", () => {
  it("en français par défaut, avec le sélecteur de langue", () => {
    render(<SiteHeader />);
    expect(screen.getByRole("link", { name: "Pourquoi Eclesify" })).toBeTruthy();
    expect(screen.getByRole("link", { name: "Écouter sur le web" })).toBeTruthy();
    expect(screen.getByRole("group", { name: "Choisir la langue" })).toBeTruthy();
  });

  it("en anglais", () => {
    setTestLocale("en");
    render(
      <>
        <SiteHeader />
        <SiteFooter />
      </>,
    );
    expect(screen.getByRole("link", { name: "Why Eclesify" })).toBeTruthy();
    expect(screen.getAllByRole("link", { name: "Listen on the web" }).length).toBe(1);
    expect(screen.getByRole("link", { name: "Terms of use" })).toBeTruthy();
    expect(screen.getByRole("link", { name: "Trending" })).toBeTruthy();
    expect(screen.getByText(/Made with care in Côte d'Ivoire/)).toBeTruthy();
    // Le sélecteur indique l'anglais comme langue active
    const en = screen.getAllByRole("button", { name: "English" })[0];
    expect(en.getAttribute("aria-pressed")).toBe("true");
  });

  it("boutons des stores en anglais : App Store publié, Google Play bientôt", () => {
    setTestLocale("en");
    render(<StoreButtons />);
    const appStore = screen.getByRole("link", { name: /App Store/ });
    expect(appStore.getAttribute("href")).toBe("https://apps.apple.com/app/eclesify/id6848227623");
    expect(screen.getByLabelText("Google Play: coming soon")).toBeTruthy();
    expect(screen.getAllByText("Coming soon to").length).toBe(1);
  });
});
