"use client";
/* eslint-disable @next/next/no-img-element -- fond flouté de la pochette (lien signé déjà redimensionné) */
import Link from "next/link";
import { useEffect, useRef } from "react";
import { setAudioOnly, setVolume, skip, toggle, toggleMute } from "@/lib/client/player";
import { usePlayer } from "@/lib/client/hooks";
import { Cover, coverGradient } from "../Cover";
import { Icon } from "../Icon";
import { SleepMenu, SpeedMenu } from "./Menus";
import { Seekbar } from "./Seekbar";
import { VideoHost } from "./VideoHost";
import styles from "./Player.module.css";

/**
 * Lecteur plein écran façon Apple Musique : fond flouté dérivé de la pochette, grande pochette
 * (ou la vidéo), titre, progression et commandes fines. Fenêtre modale : Échap ferme, le focus
 * reste dans le lecteur et revient ensuite sur le mini-lecteur.
 */
export function NowPlaying({ onClose, onStop }: { onClose: () => void; onStop: () => void }) {
  const p = usePlayer();
  const ref = useRef<HTMLDivElement>(null);
  const t = p.current;
  // Fonction de fermeture la plus récente, sans relancer l'effet (le lecteur se redessine souvent)
  const closeRef = useRef(onClose);
  useEffect(() => {
    closeRef.current = onClose;
  });

  useEffect(() => {
    const before = document.activeElement as HTMLElement | null;
    const root = ref.current;
    root?.querySelector<HTMLElement>("[data-autofocus]")?.focus();
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        closeRef.current();
        return;
      }
      if (e.key !== "Tab" || !root) return;
      const items = [...root.querySelectorAll<HTMLElement>("a[href], button:not([disabled]), input, [tabindex]:not([tabindex='-1'])")].filter((el) => el.offsetParent !== null);
      if (items.length === 0) return;
      const first = items[0];
      const last = items[items.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = overflow;
      before?.focus?.();
    };
  }, []);

  if (!t) return null;
  const art = t.coverUrl ?? t.coverWideUrl;
  const video = p.mode === "video";
  const org = t.branch.organization;

  return (
    <div className={styles.full} role="dialog" aria-modal="true" aria-label={`Lecture en cours : ${t.title}`} ref={ref}>
      <div className={styles.fullBg} aria-hidden="true" style={art ? undefined : { background: coverGradient(t.title) }}>
        {art ? <img src={art} alt="" /> : null}
      </div>
      <div className={styles.fullTop}>
        <button type="button" className={styles.fullClose} onClick={onClose} aria-label="Réduire le lecteur" data-autofocus="">
          <Icon name="chevronDown" size={22} strokeWidth={2.4} />
        </button>
        <Link href={`/t/${t.id}`} className={styles.fullLink} onClick={onClose}>
          Voir la page du message
        </Link>
      </div>

      <div className={styles.fullBody}>
        <div className={`${styles.fullArt} ${video ? styles.fullArtVideo : ""}`} data-playing={p.playing || undefined}>
          {video ? <VideoHost priority={3} className={styles.fullVideo} /> : <Cover src={art} title={t.title} priority rounded={false} />}
        </div>

        <div className={styles.fullPanel}>
          <div className={styles.fullMeta}>
            <h2 className={styles.fullTitle}>{t.title}</h2>
            <p className={styles.fullSub}>
              {t.preacher ? (
                <Link href={`/p/${t.preacher.id}`} onClick={onClose}>
                  {t.preacher.name}
                </Link>
              ) : null}
              {t.preacher ? " · " : null}
              <Link href={`/e/${org.slug}`} onClick={onClose}>
                {org.acronym ?? org.name}
              </Link>
            </p>
          </div>

          <Seekbar dark />

          <div className={styles.fullControls}>
            <button type="button" className={styles.fullCtl} onClick={() => skip(-15)} aria-label="Reculer de 15 secondes">
              <Icon name="back15" size={30} />
            </button>
            <button type="button" className={styles.fullPlay} onClick={toggle} aria-label={p.playing ? "Pause" : "Lecture"} data-loading={p.loading || undefined}>
              <Icon name={p.playing ? "pause" : "play"} size={40} />
            </button>
            <button type="button" className={styles.fullCtl} onClick={() => skip(15)} aria-label="Avancer de 15 secondes">
              <Icon name="fwd15" size={30} />
            </button>
          </div>

          <div className={styles.fullVolume}>
            <button type="button" className={styles.fullSmall} onClick={toggleMute} aria-label={p.muted ? "Rétablir le son" : "Couper le son"}>
              <Icon name={p.muted || p.volume === 0 ? "mute" : "volume"} size={18} />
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
              style={{ ["--vol" as string]: `${(p.muted ? 0 : p.volume) * 100}%` }}
            />
          </div>

          <div className={styles.fullTools}>
            <SpeedMenu />
            <SleepMenu />
            {t.mediaKind === "VIDEO" ? (
              <button
                type="button"
                className={styles.fullSmall}
                onClick={() => void setAudioOnly(p.mode === "video")}
                aria-pressed={p.mode === "audio"}
                aria-label={p.mode === "audio" ? "Revoir l'image" : "Audio seul (économise les données)"}
                title={p.mode === "audio" ? "Revoir l'image" : "Audio seul"}
              >
                <Icon name={p.mode === "audio" ? "video" : "headphones"} size={18} />
              </button>
            ) : null}
            <button type="button" className={styles.fullSmall} onClick={onStop} aria-label="Arrêter et fermer le lecteur">
              <Icon name="close" size={18} />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
