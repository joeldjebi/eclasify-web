// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { setTestLocale } from "@/test/intl";
import type { ContentLanguage, SeriesCard, Teaching } from "@/lib/types";
import { SeriesTile, TeachingCard, TeachingRow } from "./Cards";
import { Comments } from "./Comments";
import { LikeButton, ShareButton } from "./Engagement";
import { HelpedButton, ImpactProvider, ImpactSection } from "./impact/Impact";

vi.mock("next/link", () => ({
  default: ({ href, children, ...rest }: { href: string; children: React.ReactNode; prefetch?: boolean }) => (
    <a href={href} {...{ ...rest, prefetch: undefined }}>
      {children}
    </a>
  ),
}));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn() }),
  usePathname: () => "/t/t1",
}));
const session = { status: "guest" as "authenticated" | "guest", me: null };
vi.mock("@/lib/client/hooks", async (orig) => ({
  ...(await orig<typeof import("@/lib/client/hooks")>()),
  useSession: () => session,
}));

afterEach(cleanup);

const teaching = (language?: ContentLanguage): Teaching => ({
  id: "t1",
  title: "La croix",
  description: null,
  bibleReferences: [],
  episodeNumber: null,
  publishedAt: "2026-12-13T01:40:47.537Z",
  commentsEnabled: true,
  branch: { id: "b", name: "Yopougon", city: "Yopougon", organization: { id: "o", name: "Assemblée Source de Vie", slug: "asv", acronym: "ASV", logoUrl: null } },
  preacher: { id: "p", firstName: "Grâce", lastName: "Bamba", name: "Grâce Bamba", title: null, avatarUrl: null },
  themes: [],
  likeCount: 0,
  likedByMe: false,
  commentCount: 0,
  series: null,
  mediaKind: "AUDIO",
  durationSec: 3900,
  coverUrl: null,
  language,
});

const series = (language?: ContentLanguage): SeriesCard => ({ id: "s1", title: "Marcher par la foi", type: "PODCAST", language, coverUrl: null });

describe("pastille de langue du contenu sur les cartes", () => {
  it("interface FR : « EN » sur un message en anglais, rien sur un message en français ou sans langue", () => {
    const { rerender } = render(<TeachingCard teaching={teaching("en")} />);
    expect(screen.getByText("EN")).toBeTruthy();
    expect(screen.getByText("En anglais")).toBeTruthy();
    rerender(<TeachingCard teaching={teaching("fr")} />);
    expect(screen.queryByText("EN")).toBeNull();
    expect(screen.queryByText("FR")).toBeNull();
    rerender(<TeachingCard teaching={teaching()} />);
    expect(screen.queryByText("FR")).toBeNull();
  });

  it("interface EN : « FR » sur un message en français, rien sur un message en anglais", () => {
    setTestLocale("en");
    const { rerender } = render(<TeachingRow teaching={teaching("fr")} />);
    expect(screen.getByText("FR")).toBeTruthy();
    expect(screen.getByText("In French")).toBeTruthy();
    rerender(<TeachingRow teaching={teaching("en")} />);
    expect(screen.queryByText("EN")).toBeNull();
    expect(screen.queryByText("FR")).toBeNull();
  });

  it("série : badge seulement si la langue diffère, type traduit", () => {
    const { rerender } = render(<SeriesTile series={series("en")} />);
    expect(screen.getByText("EN")).toBeTruthy();
    expect(screen.getAllByText("Podcast").length).toBeGreaterThan(0);
    rerender(<SeriesTile series={series("fr")} />);
    expect(screen.queryByText("EN")).toBeNull();
  });
});

describe("message en anglais", () => {
  it("carte et ligne : durées au format anglais", () => {
    setTestLocale("en");
    render(<TeachingRow teaching={{ ...teaching("en"), mediaKind: "VIDEO" }} />);
    expect(screen.getByText(/1 hr 5 min · Video/)).toBeTruthy();
  });

  it("J'aime et Partager : noms accessibles en anglais", () => {
    setTestLocale("en");
    render(
      <>
        <LikeButton teachingId="t1" liked={false} count={1250} />
        <ShareButton teachingId="t1" title="The cross" count={1} />
      </>,
    );
    expect(screen.getByRole("button", { name: "Like, 1.3K likes" }).textContent).toBe("1.3K");
    expect(screen.getByRole("button", { name: "Share, 1 share" })).toBeTruthy();
  });

  it("« Ce message m'a aidé » et témoignages en anglais", () => {
    setTestLocale("en");
    render(
      <ImpactProvider teachingId="t1" initial={{ helpedCount: 14, reasons: { CONSOLED: 9, ANSWERED: 1 }, mine: null }}>
        <HelpedButton />
        <ImpactSection
          initial={{
            items: [{ id: "x", text: "It lifted me up.", reasons: ["CONSOLED"], author: null, createdAt: "2026-12-14T09:00:00.000Z", teaching: teaching("en") }],
            nextCursor: null,
          }}
          now="2026-12-15T09:00:00.000Z"
        />
      </ImpactProvider>,
    );
    expect(screen.getByRole("button", { name: "This message helped me, 14 people" })).toBeTruthy();
    expect(screen.getByRole("heading", { name: "This message helped 14 people" })).toBeTruthy();
    expect(screen.getByText("9 comforted")).toBeTruthy();
    expect(screen.getByText("1 found an answer")).toBeTruthy();
    expect(screen.getByText("Anonymous")).toBeTruthy();
    expect(screen.getByText("yesterday")).toBeTruthy();
  });

  it("commentaires : titre, tri, état vide et invitation à se connecter", () => {
    setTestLocale("en");
    render(<Comments teachingId="t1" initial={{ items: [], total: 0, page: 1, limit: 20 }} enabled />);
    expect(screen.getByRole("heading", { name: "Comments" })).toBeTruthy();
    expect(screen.getByRole("tab", { name: "Newest" })).toBeTruthy();
    expect(screen.getByText("Be the first to share what this message meant to you.")).toBeTruthy();
    expect(screen.getByRole("link", { name: "Sign in to comment" })).toBeTruthy();
  });
});
