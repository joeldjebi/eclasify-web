"use client";
import { useTranslations } from "next-intl";
import { useSyncExternalStore } from "react";
import { setThemePref, type ThemePref } from "@/lib/client/storage";
import { Icon } from "./Icon";

function subscribe(cb: () => void) {
  const obs = new MutationObserver(cb);
  obs.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] });
  return () => obs.disconnect();
}
const getTheme = () => (document.documentElement.dataset.theme === "dark" ? "dark" : "light");

export function applyTheme(pref: ThemePref) {
  setThemePref(pref);
  const dark = pref === "dark" || (pref === "system" && window.matchMedia("(prefers-color-scheme: dark)").matches);
  document.documentElement.dataset.theme = dark ? "dark" : "light";
  // Barre du navigateur (mobile) assortie au thème choisi
  document.querySelectorAll('meta[name="theme-color"]').forEach((m) => m.setAttribute("content", dark ? "#0F1115" : "#FFFFFF"));
}

/** Bascule rapide clair/sombre (le Profil propose aussi « Automatique »). */
export function ThemeToggle() {
  const t = useTranslations("Theme");
  const theme = useSyncExternalStore(subscribe, getTheme, () => "light");
  const dark = theme === "dark";
  return (
    <button
      type="button"
      className="icon-btn"
      onClick={() => applyTheme(dark ? "light" : "dark")}
      aria-label={dark ? t("toLight") : t("toDark")}
    >
      <Icon name={dark ? "sun" : "moon"} size={20} />
    </button>
  );
}
