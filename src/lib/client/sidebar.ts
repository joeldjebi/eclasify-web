"use client";
/**
 * État de la barre latérale (déployée / rail) persisté dans localStorage, et tiroir des petits
 * écrans. La préférence est aussi posée sur <html data-sidebar> avant l'affichage (pas de saut).
 */
import { useSyncExternalStore } from "react";
import { parseSidebarMode, SIDEBAR_STORAGE_KEY, toggleSidebar, type SidebarState } from "../layout";

type Listener = () => void;
const listeners = new Set<Listener>();
let state: SidebarState | null = null;
const SERVER: SidebarState = { mode: "expanded", drawerOpen: false };

function load(): SidebarState {
  if (state) return state;
  // Valeur posée avant l'affichage par le script de thème (localStorage ou ?sidebar=)
  let raw: string | null = typeof document !== "undefined" ? document.documentElement.dataset.sidebar ?? null : null;
  if (!raw) try {
    raw = localStorage.getItem(SIDEBAR_STORAGE_KEY);
  } catch {
    // navigation privée
  }
  state = { mode: parseSidebarMode(raw), drawerOpen: false };
  return state;
}

function set(next: SidebarState) {
  const prev = load();
  state = next;
  if (prev.mode !== next.mode) {
    try {
      localStorage.setItem(SIDEBAR_STORAGE_KEY, JSON.stringify(next.mode));
    } catch {
      // ignoré
    }
  }
  if (typeof document !== "undefined") document.documentElement.dataset.sidebar = next.mode;
  listeners.forEach((l) => l());
}

export function getSidebarState(): SidebarState {
  return typeof window === "undefined" ? SERVER : load();
}

export function subscribeSidebar(l: Listener) {
  listeners.add(l);
  return () => listeners.delete(l);
}

/** Bouton « menu » : rail ⇄ déployée sur grand écran, tiroir sinon. */
export function toggleMenu(watchPage = false) {
  set(toggleSidebar(load(), window.innerWidth, watchPage));
}

export function closeDrawer() {
  const s = load();
  if (s.drawerOpen) set({ ...s, drawerOpen: false });
}

export function useSidebar() {
  return useSyncExternalStore(subscribeSidebar, getSidebarState, () => SERVER);
}

/** Pour les tests. */
export function __resetSidebarForTests() {
  state = null;
  listeners.clear();
}
