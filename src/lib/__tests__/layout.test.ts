import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import {
  GRID_BREAKPOINTS,
  gridColumns,
  interleaveRows,
  parseSidebarMode,
  sidebarPresentation,
  toggleSidebar,
  usesDrawer,
} from "../layout";

describe("grille de l'accueil", () => {
  it("5 colonnes ≥ 1680, 4 ≥ 1280, 3 ≥ 1024, 2 ≥ 640, 1 en dessous", () => {
    expect(gridColumns(1920)).toBe(5);
    expect(gridColumns(1680)).toBe(5);
    expect(gridColumns(1679)).toBe(4);
    expect(gridColumns(1440)).toBe(4);
    expect(gridColumns(1280)).toBe(4);
    expect(gridColumns(1279)).toBe(3);
    expect(gridColumns(1024)).toBe(3);
    expect(gridColumns(1023)).toBe(2);
    expect(gridColumns(640)).toBe(2);
    expect(gridColumns(639)).toBe(1);
    expect(gridColumns(390)).toBe(1);
    expect(gridColumns(Number.NaN)).toBe(1);
  });

  it("les media queries CSS suivent exactement les mêmes seuils", () => {
    const css = readFileSync(fileURLToPath(new URL("../../components/feed/Feed.module.css", import.meta.url)), "utf8");
    const rules = [...css.matchAll(/@media \(min-width: (\d+)px\) \{\s*\.grid \{\s*grid-template-columns: repeat\((\d+), minmax\(0, 1fr\)\);/g)].map((m) => ({
      minWidth: Number(m[1]),
      columns: Number(m[2]),
    }));
    const expected = GRID_BREAKPOINTS.filter((b) => b.minWidth > 0)
      .map((b) => ({ minWidth: b.minWidth, columns: b.columns }))
      .sort((a, b) => a.minWidth - b.minWidth);
    expect(rules).toEqual(expected);
    expect(css).toMatch(/\.grid \{\s*display: grid;\s*grid-template-columns: minmax\(0, 1fr\);/);
  });

  it("intercale les rangées spéciales après 2 rangées, puis toutes les 3 rangées", () => {
    const items = Array.from({ length: 40 }, (_, i) => i);
    const blocks = interleaveRows(items, 4, ["courts", "collection"]);
    expect(blocks.map((b) => (b.kind === "cards" ? b.items.length : b.special))).toEqual([8, "courts", 12, "collection", 20]);
    // Une seule colonne (mobile) : après 2 cartes
    expect(interleaveRows(items.slice(0, 3), 1, ["courts"]).map((b) => b.kind)).toEqual(["cards", "special", "cards"]);
  });

  it("ne place pas de rangée spéciale si la grille est trop courte", () => {
    const blocks = interleaveRows([1, 2, 3], 4, ["courts"]);
    expect(blocks).toEqual([{ kind: "cards", items: [1, 2, 3] }]);
    expect(interleaveRows([], 4, ["courts"])).toEqual([]);
  });
});

describe("barre latérale", () => {
  it("préférence enregistrée : déployée par défaut, « mini » reconnu", () => {
    expect(parseSidebarMode(null)).toBe("expanded");
    expect(parseSidebarMode('"mini"')).toBe("mini");
    expect(parseSidebarMode("mini")).toBe("mini");
    expect(parseSidebarMode('"expanded"')).toBe("expanded");
    expect(parseSidebarMode("{oups")).toBe("expanded");
  });

  it("grand écran : le menu bascule déployée ⇄ rail", () => {
    const s1 = toggleSidebar({ mode: "expanded", drawerOpen: false }, 1440);
    expect(s1).toEqual({ mode: "mini", drawerOpen: false });
    expect(sidebarPresentation(s1, 1440)).toBe("mini");
    const s2 = toggleSidebar(s1, 1440);
    expect(sidebarPresentation(s2, 1440)).toBe("expanded");
  });

  it("sous 1024 px : tiroir en surimpression, sans toucher la préférence", () => {
    expect(usesDrawer(1023)).toBe(true);
    expect(usesDrawer(1024)).toBe(false);
    const closed = { mode: "mini" as const, drawerOpen: false };
    expect(sidebarPresentation(closed, 390)).toBe("hidden");
    const open = toggleSidebar(closed, 390);
    expect(open).toEqual({ mode: "mini", drawerOpen: true });
    expect(sidebarPresentation(open, 390)).toBe("drawer");
    expect(toggleSidebar(open, 390).drawerOpen).toBe(false);
  });

  it("page de lecture : toujours en tiroir, comme YouTube", () => {
    expect(usesDrawer(1920, true)).toBe(true);
    expect(sidebarPresentation({ mode: "expanded", drawerOpen: false }, 1920, true)).toBe("hidden");
    expect(toggleSidebar({ mode: "expanded", drawerOpen: false }, 1920, true)).toEqual({ mode: "expanded", drawerOpen: true });
  });
});
