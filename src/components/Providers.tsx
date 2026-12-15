"use client";
import { useLocale } from "next-intl";
import { useRouter } from "next/navigation";
import { useEffect, useRef } from "react";
import { accountLocaleToApply, writeLocaleCookie } from "@/lib/client/locale";
import { init, mergeServerHistory, skip, toggle, toggleMute, getPlayerState } from "@/lib/client/player";
import { api, bootstrapSession } from "@/lib/client/session";
import { useSession } from "@/lib/client/hooks";
import type { HistoryItem, Page } from "@/lib/types";
import { Toaster } from "./Toaster";

function isTypingTarget(t: EventTarget | null): boolean {
  if (!(t instanceof HTMLElement)) return false;
  if (t.isContentEditable) return true;
  const tag = t.tagName;
  return tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT";
}

/** Démarrage côté navigateur : session, lecteur, raccourcis clavier, thème système. */
export function Providers({ children }: { children: React.ReactNode }) {
  const session = useSession();
  const merged = useRef(false);
  const locale = useLocale();
  const router = useRouter();

  useEffect(() => {
    init();
    void bootstrapSession();
  }, []);

  // Fusion de l'historique du compte à la connexion (la dernière écoute l'emporte)
  useEffect(() => {
    if (session.status !== "authenticated" || merged.current) return;
    merged.current = true;
    api<Page<HistoryItem>>("me/history?limit=100", { auth: true })
      .then((h) => mergeServerHistory(h.items))
      .catch(() => undefined);
  }, [session.status]);

  // À la connexion : reprendre la langue du compte si elle existe (cookie + nouveau rendu traduit)
  const accountLocale = accountLocaleToApply(session.me, locale);
  const appliedLocale = useRef<string | null>(null);
  useEffect(() => {
    // Une seule fois par langue (pas de boucle si le cookie est refusé par le navigateur)
    if (!accountLocale || appliedLocale.current === accountLocale) return;
    appliedLocale.current = accountLocale;
    writeLocaleCookie(accountLocale);
    router.refresh();
  }, [accountLocale, router]);

  // Raccourcis : Espace / K = lecture-pause, ← → (J / L) = ∓15 s, M = muet
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey) return;
      if (isTypingTarget(e.target)) return;
      if (!getPlayerState().current) return;
      const onControl = e.target instanceof HTMLElement && !!e.target.closest("button, a, [role=slider], [role=button]");
      switch (e.key) {
        case " ":
          if (onControl) return;
          e.preventDefault();
          toggle();
          break;
        case "k":
        case "K":
          toggle();
          break;
        case "ArrowLeft":
        case "j":
        case "J":
          if (e.key === "ArrowLeft" && onControl && (e.target as HTMLElement).getAttribute("role") === "slider") return;
          e.preventDefault();
          skip(-15);
          break;
        case "ArrowRight":
        case "l":
        case "L":
          if (e.key === "ArrowRight" && onControl && (e.target as HTMLElement).getAttribute("role") === "slider") return;
          e.preventDefault();
          skip(15);
          break;
        case "m":
        case "M":
          toggleMute();
          break;
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  // Thème « Automatique » : suivre les changements du système
  useEffect(() => {
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const apply = () => {
      let pref = "system";
      try {
        pref = JSON.parse(localStorage.getItem("ecl.theme") || '"system"');
      } catch {
        // ignoré
      }
      if (pref === "system") document.documentElement.dataset.theme = mq.matches ? "dark" : "light";
    };
    mq.addEventListener("change", apply);
    return () => mq.removeEventListener("change", apply);
  }, []);

  return (
    <>
      {children}
      <Toaster />
    </>
  );
}

/** Script inline (avant affichage) : applique le thème choisi et l'état de la barre latérale sans flash. */
export const THEME_SCRIPT = `(function(){var r=document.documentElement;try{var q=new URLSearchParams(location.search).get('theme');var p=(q==='light'||q==='dark')?q:JSON.parse(localStorage.getItem('ecl.theme')||'"system"');var d=p==='dark'||(p!=='light'&&matchMedia('(prefers-color-scheme: dark)').matches);r.dataset.theme=d?'dark':'light';}catch(e){}try{var sb=new URLSearchParams(location.search).get('sidebar');r.dataset.sidebar=(sb==='mini'||sb==='expanded')?sb:JSON.parse(localStorage.getItem('ecl.sidebar')||'"expanded"')==='mini'?'mini':'expanded';}catch(e){r.dataset.sidebar='expanded';}})();`;
