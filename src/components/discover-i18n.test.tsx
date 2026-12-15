// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { setTestLocale } from "@/test/intl";
import type { Teaching } from "@/lib/types";
import { ContentLanguageFilter } from "./ContentLanguageFilter";
import { audienceLabel, statsLine, VideoCard } from "./feed/VideoCard";
import { SeeAllTile } from "./SeeAll";

const replace = vi.fn();
let search = "q=foi";
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace }),
  usePathname: () => "/recherche",
  useSearchParams: () => new URLSearchParams(search),
}));
vi.mock("next/link", () => ({
  default: ({ href, children, ...rest }: { href: string; children: React.ReactNode; prefetch?: boolean }) => (
    <a href={href} {...{ ...rest, prefetch: undefined }}>
      {children}
    </a>
  ),
}));

afterEach(() => {
  cleanup();
  replace.mockReset();
  search = "q=foi";
});

const teaching = (patch: Partial<Teaching> = {}): Teaching => ({
  id: "49fb77fa-bc22-439c-a186-703f0c9c4b54",
  title: "La croix",
  description: null,
  bibleReferences: [],
  episodeNumber: null,
  publishedAt: "2026-12-13T01:40:47.537Z",
  commentsEnabled: true,
  branch: { id: "b", name: "Yopougon", city: "Yopougon", organization: { id: "o", name: "Assemblée Source de Vie", slug: "asv", acronym: "ASV", logoUrl: null } },
  preacher: { id: "p", firstName: "Grâce", lastName: "Bamba", name: "Grâce Bamba", title: null, avatarUrl: null },
  themes: [],
  likeCount: 2,
  likedByMe: false,
  commentCount: 1,
  series: null,
  mediaKind: "VIDEO",
  durationSec: 2700,
  coverUrl: null,
  ...patch,
});

const now = new Date("2026-12-16T01:40:47.537Z");

describe("cartes en anglais", () => {
  it("écoutes, J'aime et date relative en anglais", () => {
    setTestLocale("en");
    expect(statsLine(teaching({ listenCount: 1234 }), now)).toBe("1.2K listens · 3 days ago");
    expect(statsLine(teaching({ listenCount: 1 }), now)).toBe("1 listen · 3 days ago");
    expect(audienceLabel(teaching())).toBe("2 likes");
    expect(audienceLabel(teaching({ likeCount: 1 }))).toBe("1 like");
  });

  it("carte rendue en anglais (lecture, menu, lien)", () => {
    setTestLocale("en");
    render(<VideoCard teaching={teaching({ listenCount: 1250 })} now={now} />);
    expect(screen.getByText("1.3K listens · 3 days ago")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Watch: La croix" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "More actions: La croix" })).toBeTruthy();
    expect(screen.getByRole("link", { name: "View Grâce Bamba" })).toBeTruthy();
  });

  it("tuile « See all » en anglais", () => {
    setTestLocale("en");
    render(<SeeAllTile href="/collection/noel" total={42} label="Christmas" />);
    expect(screen.getByRole("link", { name: "See all: Christmas (42 messages)" })).toBeTruthy();
  });
});

describe("pastille de langue du contenu", () => {
  it("visible pour un message en anglais dans l'interface française", () => {
    render(<VideoCard teaching={teaching({ language: "en" })} now={now} />);
    expect(screen.getByText("EN")).toBeTruthy();
    expect(screen.getByText("En anglais")).toBeTruthy();
  });
  it("absente pour un message dans la langue de l'interface, ou sans langue", () => {
    render(<VideoCard teaching={teaching({ language: "fr" })} now={now} />);
    expect(screen.queryByText("FR")).toBeNull();
    cleanup();
    render(<VideoCard teaching={teaching()} now={now} />);
    expect(screen.queryByText(/^(FR|EN)$/)).toBeNull();
  });
  it("interface anglaise : « FR » sur un message français", () => {
    setTestLocale("en");
    render(<VideoCard teaching={teaching({ language: "fr" })} now={now} />);
    expect(screen.getByText("FR")).toBeTruthy();
    expect(screen.queryByText("EN")).toBeNull();
  });
});

describe("filtre de langue des messages", () => {
  it("propose toutes les langues, français et anglais (interface française)", () => {
    render(<ContentLanguageFilter />);
    const select = screen.getByRole("combobox", { name: "Langue des messages" }) as HTMLSelectElement;
    expect(select.value).toBe("");
    expect([...select.options].map((o) => o.textContent)).toEqual(["Toutes les langues", "Français", "English"]);
  });
  it("met à jour ?language= et revient à la première page", () => {
    search = "q=foi&page=3";
    render(<ContentLanguageFilter />);
    fireEvent.change(screen.getByRole("combobox"), { target: { value: "en" } });
    expect(replace).toHaveBeenCalledWith("/recherche?q=foi&language=en", { scroll: false });
  });
  it("« All languages » retire le paramètre (interface anglaise)", () => {
    setTestLocale("en");
    search = "q=foi&language=fr";
    render(<ContentLanguageFilter />);
    const select = screen.getByRole("combobox", { name: "Message language" }) as HTMLSelectElement;
    expect(select.value).toBe("fr");
    expect(select.options[0].textContent).toBe("All languages");
    fireEvent.change(select, { target: { value: "" } });
    expect(replace).toHaveBeenCalledWith("/recherche?q=foi", { scroll: false });
  });
});
