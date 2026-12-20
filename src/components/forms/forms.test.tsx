// @vitest-environment jsdom
/** Listes déroulantes des formulaires : villes du pays et type de pièce. L'API est simulée. */
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import { useState } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { MESSAGES } from "@/test/intl";
import { CitySelect } from "./CitySelect";
import { IdTypeSelect } from "./IdTypeSelect";

const cities: unknown = [{ id: "1", name: "Abidjan" }, { id: "2", name: "Bouaké" }];
const idTypes: unknown = [{ code: "CNI", label: "Carte nationale d’identité" }, { code: "PASSPORT", label: "Passeport" }];
let failed = false;
const paths: string[] = [];
vi.mock("@/lib/client/hooks", () => ({
  useSession: () => ({ status: "authenticated", me: { country: { iso2: "SN" } } }),
  useApi: (path: string) => {
    paths.push(path);
    const data = path.endsWith("/cities") ? cities : idTypes;
    return failed ? { data: null, error: "x", loading: false } : { data, error: null, loading: false };
  },
}));

const wrap = (ui: React.ReactNode) => (
  <NextIntlClientProvider locale="fr" messages={MESSAGES.fr}>
    {ui}
  </NextIntlClientProvider>
);
function CityHost({ initial = "", spy }: { initial?: string; spy?: (v: string) => void }) {
  const [v, setV] = useState(initial);
  return <CitySelect id="c" value={v} onChange={(x) => { setV(x); spy?.(x); }} />;
}
function TypeHost({ initial = "CNI", spy }: { initial?: string; spy?: (v: string) => void }) {
  const [v, setV] = useState(initial);
  return <IdTypeSelect id="t" value={v} onChange={(x) => { setV(x); spy?.(x); }} />;
}

beforeEach(() => {
  failed = false;
  paths.length = 0;
});
afterEach(cleanup);

describe("CitySelect", () => {
  it("affiche les villes du pays du compte, avec « — » et « Autre ville… »", () => {
    render(wrap(<CityHost />));
    expect(paths[0]).toBe("countries/SN/cities");
    const opts = screen.getAllByRole("option").map((o) => o.textContent);
    expect(opts).toEqual(["—", "Abidjan", "Bouaké", "Autre ville…"]);
  });
  it("envoie le nom de la ville choisie", () => {
    const spy = vi.fn();
    render(wrap(<CityHost spy={spy} />));
    fireEvent.change(screen.getByRole("combobox"), { target: { value: "Bouaké" } });
    expect(spy).toHaveBeenCalledWith("Bouaké");
  });
  it("« Autre ville » fait apparaître un champ texte limité à 60 caractères", () => {
    const spy = vi.fn();
    render(wrap(<CityHost spy={spy} />));
    fireEvent.change(screen.getByRole("combobox"), { target: { value: "__other__" } });
    const input = screen.getByLabelText("Nom de votre ville");
    expect(input).toHaveProperty("maxLength", 60);
    fireEvent.change(input, { target: { value: "Korhogo" } });
    expect(spy).toHaveBeenLastCalledWith("Korhogo");
  });
  it("valeur existante hors liste : « Autre ville » présélectionnée avec ce nom", () => {
    render(wrap(<CityHost initial="Daloa" />));
    expect((screen.getByRole("combobox") as HTMLSelectElement).value).toBe("__other__");
    expect((screen.getByLabelText("Nom de votre ville") as HTMLInputElement).value).toBe("Daloa");
  });
  it("liste indisponible : repli sur le champ texte", () => {
    failed = true;
    const spy = vi.fn();
    render(wrap(<CityHost spy={spy} />));
    expect(screen.queryByRole("combobox")).toBeNull();
    fireEvent.change(screen.getByRole("textbox"), { target: { value: "Man" } });
    expect(spy).toHaveBeenCalledWith("Man");
  });
});

describe("IdTypeSelect", () => {
  it("envoie le CODE du type choisi, pas son libellé", () => {
    const spy = vi.fn();
    render(wrap(<TypeHost spy={spy} />));
    expect(screen.getByRole("option", { name: "Passeport" })).toBeTruthy();
    fireEvent.change(screen.getByRole("combobox"), { target: { value: "PASSPORT" } });
    expect(spy).toHaveBeenCalledWith("PASSPORT");
  });
  it("ancienne valeur libre : affichée telle quelle", () => {
    render(wrap(<TypeHost initial="Livret de famille" />));
    expect((screen.getByRole("combobox") as HTMLSelectElement).value).toBe("Livret de famille");
    expect(screen.getByRole("option", { name: "Livret de famille" })).toBeTruthy();
  });
  it("liste indisponible : repli sur les codes connus traduits", () => {
    failed = true;
    render(wrap(<TypeHost />));
    expect(screen.getAllByRole("option")).toHaveLength(5);
    expect(screen.getByRole("option", { name: "Passeport" })).toBeTruthy();
  });
});
