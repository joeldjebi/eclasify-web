// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { Teaching } from "@/lib/types";
import { ratioFor, TeachingCard } from "./Cards";
import { Cover } from "./Cover";
import { EmptyState } from "./EmptyState";
import { statsLine, VideoCard } from "./feed/VideoCard";

vi.mock("next/link", () => ({
  default: ({ href, children, ...rest }: { href: string; children: React.ReactNode; prefetch?: boolean }) => (
    <a href={href} {...{ ...rest, prefetch: undefined }}>
      {children}
    </a>
  ),
}));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn() }),
  usePathname: () => "/accueil",
}));

afterEach(cleanup);

const teaching = (patch: Partial<Teaching> = {}): Teaching => ({
  id: "49fb77fa-bc22-439c-a186-703f0c9c4b54",
  title: "La croix",
  description: null,
  bibleReferences: [],
  episodeNumber: 5,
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

describe("cartes", () => {
  it("rangée 16:9 seulement si toutes les cartes sont des vidéos", () => {
    expect(ratioFor([teaching(), teaching({ id: "2" })])).toBe("wide");
    expect(ratioFor([teaching(), teaching({ id: "2", mediaKind: "AUDIO" })])).toBe("square");
    expect(ratioFor([])).toBe("square");
  });

  it("affiche titre, pasteur, durée et un bouton de lecture accessible", () => {
    render(<TeachingCard teaching={teaching()} />);
    expect(screen.getByRole("heading", { name: "La croix" })).toBeTruthy();
    expect(screen.getByText(/Grâce Bamba/)).toBeTruthy();
    expect(screen.getByText("45 min")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Regarder : La croix" })).toBeTruthy();
    expect(screen.getByRole("link").getAttribute("href")).toBe("/t/49fb77fa-bc22-439c-a186-703f0c9c4b54");
  });

  it("pochette paresseuse, ou pochette générée sans image", () => {
    const { container, rerender } = render(<Cover src="https://img/x.jpg" title="Titre" />);
    const img = container.querySelector("img")!;
    expect(img.getAttribute("loading")).toBe("lazy");
    expect(img.getAttribute("alt")).toBe("");
    rerender(<Cover title="Marcher dans la paix" />);
    expect(screen.getByText("Marcher dans la paix")).toBeTruthy();
  });

  it("état vide rassurant", () => {
    render(<EmptyState title="Pas encore de favoris">Touchez J&apos;aime</EmptyState>);
    expect(screen.getByText("Pas encore de favoris")).toBeTruthy();
  });

  it("carte façon YouTube : vignette 16:9, durée, badge Audio, progression, pasteur · église, menu", () => {
    const now = new Date("2026-12-16T01:40:47.537Z");
    const { container } = render(
      <VideoCard teaching={teaching({ mediaKind: "AUDIO", coverUrl: "https://img/c.jpg", durationSec: 2535 })} progress={0.3} now={now} />,
    );
    expect(screen.getByRole("heading", { name: "La croix" })).toBeTruthy();
    expect(screen.getByText("42:15")).toBeTruthy();
    expect(screen.getByText("Audio")).toBeTruthy();
    expect(screen.getByText("Grâce Bamba · ASV")).toBeTruthy();
    expect(screen.getByText("2 j'aime · il y a 3 jours")).toBeTruthy();
    expect(screen.getByRole("link", { name: "Voir Grâce Bamba" }).getAttribute("href")).toBe("/p/p");
    expect(screen.getByRole("button", { name: "Plus d'actions : La croix" })).toBeTruthy();
    // Pochette carrée centrée sur sa version floutée
    expect(container.querySelectorAll("img").length).toBe(2);
    expect((container.querySelector("[style*='width: 30%']") as HTMLElement | null)?.style.width).toBe("30%");
    // Jamais de lecture automatique au survol
    expect(container.querySelector("video, audio")).toBeNull();
  });

  it("ligne de statistiques : écoutes connues (classements) avant les J'aime", () => {
    const now = new Date("2026-12-14T01:40:47.537Z");
    const ranked = { ...teaching(), metrics: { listeners: 1234, score: 1, likes: 2, openedShares: 0 } } as Teaching;
    expect(statsLine(ranked, now)).toBe("1,2 k écoutes · hier");
  });
});
