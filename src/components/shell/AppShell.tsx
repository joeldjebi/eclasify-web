"use client";
import { useTranslations } from "next-intl";
import { usePathname } from "next/navigation";
import { useEffect } from "react";
import { closeDrawer, useSidebar } from "@/lib/client/sidebar";
import { LiveNotifier } from "../live/LiveNotifier";
import { PlayerBar } from "../player/PlayerBar";
import { Sidebar } from "./Sidebar";
import { TabBar } from "./TabBar";
import { TopBar } from "./TopBar";
import styles from "./Shell.module.css";

/** Pages de lecture (prédication). La barre latérale y reste visible, comme dans les apps Apple. */
export const isWatchPath = (pathname: string) => pathname.startsWith("/t/");

/**
 * Mise en page façon Apple Musique : barre latérale translucide (déployée, en rail ou en tiroir
 * sous 1024 px), en-tête de contenu collant et translucide, lecteur, onglets du bas sur mobile.
 */
export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const t = useTranslations("AppShell");
  const sb = useSidebar();

  // Le tiroir se ferme à chaque navigation et avec Échap
  useEffect(() => {
    closeDrawer();
  }, [pathname]);
  useEffect(() => {
    if (!sb.drawerOpen) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && closeDrawer();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [sb.drawerOpen]);

  return (
    <div className={styles.shell} data-layout="browse" data-page={isWatchPath(pathname) ? "watch" : undefined} data-drawer={sb.drawerOpen ? "open" : "closed"}>
      <a href="#contenu" className="skip-link">
        {t("skipToContent")}
      </a>
      <TopBar />
      <Sidebar />
      <button type="button" className={styles.scrim} aria-label={t("closeMenu")} tabIndex={-1} onClick={closeDrawer} />
      <div className={styles.main}>
        <main id="contenu" className={styles.content} tabIndex={-1}>
          {children}
        </main>
      </div>
      <PlayerBar />
      <TabBar />
      <LiveNotifier />
    </div>
  );
}
