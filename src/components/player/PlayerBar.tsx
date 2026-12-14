"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { close, play, setVolume, skip, toggle, toggleMute } from "@/lib/client/player";
import { usePlayer } from "@/lib/client/hooks";
import { toast } from "@/lib/client/toast";
import { Cover } from "../Cover";
import { Icon } from "../Icon";
import { SleepMenu, SpeedMenu } from "./Menus";
import { ProgressLine, Seekbar } from "./Seekbar";
import { VideoHost } from "./VideoHost";
import styles from "./Player.module.css";

/**
 * Barre de lecture persistante : pleine largeur sur ordinateur (façon Spotify),
 * mini-lecteur flottant sur mobile (au-dessus de la barre d'onglets).
 */
export function PlayerBar({ withTabBar = true }: { withTabBar?: boolean }) {
  const p = usePlayer();
  const pathname = usePathname();
  const t = p.current;
  if (!t) return null;
  const onPage = pathname === `/t/${t.id}`;
  const showMiniVideo = p.mode === "video" && !onPage;
  const href = `/t/${t.id}`;

  const stop = () => {
    const snapshot = t;
    close();
    toast("Lecture arrêtée", { label: "Annuler", run: () => void play(snapshot) });
  };

  return (
    <div className={`${styles.bar} ${withTabBar ? styles.barAboveTabs : ""}`} role="region" aria-label="Lecteur">
      <div className={styles.mobileLine}>
        <ProgressLine />
      </div>
      <div className={styles.left}>
        <Link href={href} className={`${styles.thumb} ${showMiniVideo ? styles.thumbVideo : ""}`} aria-label={`Ouvrir ${t.title}`}>
          {showMiniVideo ? (
            <VideoHost priority={1} className={styles.miniVideo} />
          ) : (
            <Cover src={t.coverUrl ?? t.coverWideUrl} title={t.title} />
          )}
        </Link>
        <Link href={href} className={styles.info}>
          <span className={styles.title}>{t.title}</span>
          <span className={styles.sub}>{t.preacher?.name ?? t.branch.organization.name}</span>
        </Link>
      </div>

      <div className={styles.center}>
        <div className={styles.controls}>
          <button type="button" className={`icon-btn ${styles.hideSm}`} onClick={() => skip(-15)} aria-label="Reculer de 15 secondes">
            <Icon name="back15" />
          </button>
          <button
            type="button"
            className={styles.mainBtn}
            onClick={toggle}
            aria-label={p.playing ? "Pause" : "Lecture"}
            data-loading={p.loading || undefined}
          >
            <Icon name={p.playing ? "pause" : "play"} size={22} />
          </button>
          <button type="button" className={`icon-btn ${styles.hideSm}`} onClick={() => skip(15)} aria-label="Avancer de 15 secondes">
            <Icon name="fwd15" />
          </button>
        </div>
        <div className={styles.hideSm}>
          <Seekbar compact />
        </div>
      </div>

      <div className={styles.right}>
        <span className={styles.hideMd}>
          <SpeedMenu />
        </span>
        <span className={styles.hideMd}>
          <SleepMenu />
        </span>
        <span className={`${styles.volume} ${styles.hideMd}`}>
          <button type="button" className="icon-btn" onClick={toggleMute} aria-label={p.muted ? "Rétablir le son" : "Couper le son"}>
            <Icon name={p.muted || p.volume === 0 ? "mute" : "volume"} size={20} />
          </button>
          <input
            type="range"
            min={0}
            max={1}
            step={0.05}
            value={p.muted ? 0 : p.volume}
            onChange={(e) => setVolume(Number(e.target.value))}
            aria-label="Volume"
            className={styles.volRange}
          />
        </span>
        <Link href={href} className={`icon-btn ${styles.hideSm}`} aria-label="Ouvrir le lecteur">
          <Icon name="expand" size={20} />
        </Link>
        <button type="button" className="icon-btn" onClick={stop} aria-label="Arrêter et fermer le lecteur">
          <Icon name="close" size={20} />
        </button>
      </div>
      {p.error ? <p className={styles.softError}>{p.error}</p> : null}
    </div>
  );
}
