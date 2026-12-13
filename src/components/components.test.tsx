// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { Teaching } from "@/lib/types";
import { ratioFor, TeachingCard } from "./Cards";
import { Cover } from "./Cover";
import { EmptyState } from "./EmptyState";

vi.mock("next/link", () => ({
  default: ({ href, children, ...rest }: { href: string; children: React.ReactNode; prefetch?: boolean }) => (
    <a href={href} {...{ ...rest, prefetch: undefined }}>
      {children}
    </a>
  ),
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
});
