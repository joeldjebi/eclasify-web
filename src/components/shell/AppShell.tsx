"use client";
import { usePathname } from "next/navigation";
import { useEffect } from "react";
import { closeDrawer, useSidebar } from "@/lib/client/sidebar";
import { LiveNotifier } from "../live/LiveNotifier";
import { PlayerBar } from "../player/PlayerBar";
import { Sidebar } from "./Sidebar";
import { TabBar } from "./TabBar";
import { TopBar } from "./TopBar";
import styles from "./Shell.module.css";

/** Pages de lecture : la barre latérale reste repliée en tiroir, comme sur YouTube. */
export const isWatchPath = (pathname: string) => pathname.startsWith("/t/");

/**
 * Mise en page de l'application web façon YouTube : barre du haut fixe, barre latérale déployée,
 * en rail (icônes seules) ou en tiroir (< 1024 px et pages de lecture), lecteur, onglets mobiles.
 */
export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const sb = useSidebar();
  const watch = isWatchPath(pathname);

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
    <div className={styles.shell} data-layout={watch ? "watch" : "browse"} data-drawer={sb.drawerOpen ? "open" : "closed"}>
      <a href="#contenu" className="skip-link">
        Aller au contenu
      </a>
      <TopBar watch={watch} />
      <Sidebar />
      <button type="button" className={styles.scrim} aria-label="Fermer le menu" tabIndex={-1} onClick={closeDrawer} />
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
