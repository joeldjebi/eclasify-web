// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { Teaching } from "@/lib/types";
import { ratioFor, TeachingCard } from "./Cards";
import { Cover } from "./Cover";
import { EmptyState } from "./EmptyState";
import { audienceLabel, statsLine, VideoCard } from "./feed/VideoCard";
import { SeeAllTile, TitleLink } from "./SeeAll";
import { Segmented } from "./Segmented";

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

  it("carte façon Apple TV : vignette 16:9, durée, badge Audio, progression, pasteur · église, lecture, menu", () => {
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
    // Bouton Lecture rond (lance le lecteur global, jamais de lecture automatique)
    expect(screen.getByRole("button", { name: "Écouter : La croix" })).toBeTruthy();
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

  it("ligne de statistiques : écoutes qualifiées (listenCount) au format compact", () => {
    const now = new Date("2026-12-16T01:40:47.537Z");
    expect(statsLine(teaching({ listenCount: 1234 }), now)).toBe("1,2 k écoutes · il y a 3 jours");
    expect(statsLine(teaching({ listenCount: 1 }), now)).toBe("1 écoute · il y a 3 jours");
    expect(statsLine(teaching({ listenCount: 2_500_000 }), now)).toBe("2,5 M écoutes · il y a 3 jours");
  });

  it("0 écoute : la date seule (ni « 0 écoute », ni J'aime)", () => {
    const now = new Date("2026-12-16T01:40:47.537Z");
    expect(statsLine(teaching({ listenCount: 0, likeCount: 5 }), now)).toBe("il y a 3 jours");
    expect(audienceLabel(teaching({ listenCount: 0 }))).toBe("");
  });

  it("listenCount prioritaire sur les métriques de période d'un classement", () => {
    const ranked = { ...teaching({ listenCount: 980 }), metrics: { listeners: 12, score: 1, likes: 2, openedShares: 0 } } as Teaching;
    expect(audienceLabel(ranked)).toBe("980 écoutes");
  });

  it("sans listenCount (ancienne API) : J'aime, puis rien", () => {
    expect(audienceLabel(teaching())).toBe("2 j'aime");
    expect(audienceLabel(teaching({ likeCount: 0 }))).toBe("");
  });

  it("carte : écoutes affichées sous le titre", () => {
    const now = new Date("2026-12-16T01:40:47.537Z");
    render(<VideoCard teaching={teaching({ listenCount: 1250 })} now={now} />);
    expect(screen.getByText("1,3 k écoutes · il y a 3 jours")).toBeTruthy();
  });
});

describe("contrôle segmenté", () => {
  it("un seul segment actif, changement au clic", () => {
    const onChange = vi.fn();
    render(
      <Segmented
        label="Type de messages"
        segments={[
          { key: "all", label: "Tout" },
          { key: "audio", label: "Audio" },
          { key: "video", label: "Vidéo" },
        ]}
        active="all"
        onChange={onChange}
      />,
    );
    expect(screen.getByRole("group", { name: "Type de messages" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Tout" }).getAttribute("aria-pressed")).toBe("true");
    expect(screen.getByRole("button", { name: "Audio" }).getAttribute("aria-pressed")).toBe("false");
    fireEvent.click(screen.getByRole("button", { name: "Vidéo" }));
    expect(onChange).toHaveBeenCalledWith("video");
  });
});

describe("rangées horizontales", () => {
  it("titre « Titre › » cliquable vers la page dédiée", () => {
    render(
      <h2>
        <TitleLink href="/courts">Courts messages</TitleLink>
      </h2>,
    );
    const link = screen.getByRole("link", { name: "Courts messages" });
    expect(link.getAttribute("href")).toBe("/courts");
    expect(link.querySelector("svg")).toBeTruthy();
  });

  it("tuile « Voir tout » avec le total s'il est connu", () => {
    const { rerender } = render(<SeeAllTile href="/collection/noel" total={42} label="Noël" />);
    const link = screen.getByRole("link", { name: "Voir tout : Noël (42 messages)" });
    expect(link.getAttribute("href")).toBe("/collection/noel");
    expect(screen.getByText("Voir tout")).toBeTruthy();
    expect(screen.getByText("42 messages")).toBeTruthy();
    rerender(<SeeAllTile href="/tendances" total={null} label="Tendances" />);
    expect(screen.getByRole("link", { name: "Voir tout : Tendances" })).toBeTruthy();
    expect(screen.queryByText(/messages/)).toBeNull();
  });
});
