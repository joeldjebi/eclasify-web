// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { __resetSidebarForTests, closeDrawer, getSidebarState, toggleMenu } from "./sidebar";

function setWidth(w: number) {
  Object.defineProperty(window, "innerWidth", { configurable: true, value: w });
}

describe("état de la barre latérale (navigateur)", () => {
  beforeEach(() => {
    localStorage.clear();
    delete document.documentElement.dataset.sidebar;
    __resetSidebarForTests();
  });
  afterEach(() => setWidth(1024));

  it("persiste le rail dans localStorage et sur <html data-sidebar>", () => {
    setWidth(1440);
    expect(getSidebarState().mode).toBe("expanded");
    toggleMenu();
    expect(getSidebarState().mode).toBe("mini");
    expect(localStorage.getItem("ecl.sidebar")).toBe('"mini"');
    expect(document.documentElement.dataset.sidebar).toBe("mini");
    // Rechargement : la préférence est relue
    __resetSidebarForTests();
    delete document.documentElement.dataset.sidebar;
    expect(getSidebarState().mode).toBe("mini");
  });

  it("reprend la valeur posée avant l'affichage par le script de thème", () => {
    document.documentElement.dataset.sidebar = "mini";
    expect(getSidebarState().mode).toBe("mini");
  });

  it("petit écran : ouvre et ferme le tiroir sans changer la préférence", () => {
    setWidth(390);
    toggleMenu();
    expect(getSidebarState()).toEqual({ mode: "expanded", drawerOpen: true });
    expect(localStorage.getItem("ecl.sidebar")).toBeNull();
    closeDrawer();
    expect(getSidebarState().drawerOpen).toBe(false);
  });
});
