import { PlayerBar } from "../player/PlayerBar";
import { Sidebar } from "./Sidebar";
import { TabBar } from "./TabBar";
import { TopBar } from "./TopBar";
import styles from "./Shell.module.css";

/** Mise en page de l'application web : barre latérale, barre du haut, contenu, lecteur, onglets. */
export function AppShell({ children }: { children: React.ReactNode }) {
  return (
    <div className={styles.shell}>
      <a href="#contenu" className="skip-link">
        Aller au contenu
      </a>
      <Sidebar />
      <div className={styles.main}>
        <TopBar />
        <main id="contenu" className={styles.content} tabIndex={-1}>
          {children}
        </main>
      </div>
      <PlayerBar />
      <TabBar />
    </div>
  );
}
