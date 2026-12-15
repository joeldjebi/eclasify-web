// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { accountLocaleToApply } from "@/lib/client/locale";
import { endSessionLocally, setMe } from "@/lib/client/session";
import { setTestLocale } from "@/test/intl";
import { LanguageSwitcher } from "./LanguageSwitcher";

const refresh = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh, push: vi.fn(), replace: vi.fn() }) }));

function jwt(expInSec: number) {
  const b = (o: object) => btoa(JSON.stringify(o)).replace(/=+$/, "");
  return `${b({ alg: "none" })}.${b({ exp: Math.floor(Date.now() / 1000) + expInSec })}.sig`;
}
const json = (status: number, body: unknown) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
const ME = { id: "u1", firstName: "Awa", lastName: null, phone: "+2250700000000", email: null, avatarUrl: null, locale: "fr" as const };

beforeEach(() => {
  refresh.mockReset();
  document.cookie = "NEXT_LOCALE=; max-age=0";
});
afterEach(() => {
  cleanup();
  endSessionLocally();
  vi.restoreAllMocks();
});

async function clickEnglish() {
  await act(async () => {
    fireEvent.click(screen.getByRole("button", { name: "English" }));
  });
  await vi.waitFor(() => expect(refresh).toHaveBeenCalled());
}

describe("sélecteur de langue", () => {
  it("en français : groupe nommé, FR actif", () => {
    render(<LanguageSwitcher />);
    expect(screen.getByRole("group", { name: "Choisir la langue" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Français" }).getAttribute("aria-pressed")).toBe("true");
    expect(screen.getByRole("button", { name: "English" }).getAttribute("aria-pressed")).toBe("false");
  });

  it("en anglais : libellés anglais, EN actif", () => {
    setTestLocale("en");
    render(<LanguageSwitcher />);
    expect(screen.getByRole("group", { name: "Choose language" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "English" }).getAttribute("aria-pressed")).toBe("true");
  });

  it("invité : écrit le cookie et rafraîchit, sans appel à l'API", async () => {
    const f = vi.spyOn(globalThis, "fetch").mockResolvedValue(json(200, {}));
    render(<LanguageSwitcher />);
    await clickEnglish();
    expect(document.cookie).toContain("NEXT_LOCALE=en");
    expect(f).not.toHaveBeenCalled();
  });

  it("connecté : enregistre la langue sur le compte (PATCH auth/me) puis rafraîchit", async () => {
    const f = vi.spyOn(globalThis, "fetch").mockImplementation(async (url, init) => {
      if (String(url) === "/api/auth/refresh") return json(200, { accessToken: jwt(600) });
      if (String(url) === "/api/proxy/auth/me" && init?.method === "PATCH") return json(200, { ...ME, locale: "en" });
      return json(404, {});
    });
    setMe(ME);
    render(<LanguageSwitcher />);
    await clickEnglish();
    expect(document.cookie).toContain("NEXT_LOCALE=en");
    const patch = f.mock.calls.find(([u, i]) => String(u) === "/api/proxy/auth/me" && i?.method === "PATCH");
    expect(patch).toBeTruthy();
    expect(JSON.parse(String(patch![1]!.body))).toEqual({ locale: "en" });
  });

  it("ne fait rien sur la langue déjà active", () => {
    render(<LanguageSwitcher />);
    fireEvent.click(screen.getByRole("button", { name: "Français" }));
    expect(refresh).not.toHaveBeenCalled();
  });
});

describe("langue du compte à la connexion", () => {
  it("reprise seulement si elle existe et diffère de l'interface", () => {
    expect(accountLocaleToApply({ locale: "en" }, "fr")).toBe("en");
    expect(accountLocaleToApply({ locale: "fr" }, "fr")).toBeNull();
    expect(accountLocaleToApply({ locale: null }, "en")).toBeNull();
    expect(accountLocaleToApply(null, "fr")).toBeNull();
  });
});
