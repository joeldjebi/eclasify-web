"use client";
/* eslint-disable @next/next/no-img-element -- fond flouté de la pochette (lien signé déjà redimensionné) */
import Link from "next/link";
import { useTranslations } from "next-intl";
import { useEffect, useRef } from "react";
import { setAudioOnly, setVolume, skip, toggle, toggleMute } from "@/lib/client/player";
import { usePlayer } from "@/lib/client/hooks";
import { Cover, coverGradient } from "../Cover";
import { TestimonyButton, TestimonyPromptCard, useTestimonyLauncher } from "../impact/TestimonyPrompt";
import { Icon } from "../Icon";
import { DataSaverMenu, SleepMenu, SpeedMenu } from "./Menus";
import { PipButton } from "./PipButton";
import { Seekbar } from "./Seekbar";
import { AudioLangMenu } from "./AudioLang";
import { SubtitleMenu, TranscriptButton, TranscriptPanel } from "./Subtitles";
import { VideoHost } from "./VideoHost";
import styles from "./Player.module.css";

/**
 * Lecteur plein écran façon Apple Musique : fond flouté dérivé de la pochette, grande pochette
 * (ou la vidéo), titre, progression et commandes fines. Fenêtre modale : Échap ferme, le focus
 * reste dans le lecteur et revient ensuite sur le mini-lecteur.
 */
export function NowPlaying({ onClose, onStop }: { onClose: () => void; onStop: () => void }) {
  const p = usePlayer();
  const tr = useTranslations("Player");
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

  const launcher = useTestimonyLauncher(t?.id ?? "");
  if (!t) return null;
  const art = t.coverUrl ?? t.coverWideUrl;
  const video = p.mode === "video";
  const org = t.branch.organization;

  return (
    <div className={styles.full} role="dialog" aria-modal="true" aria-label={tr("nowPlaying", { title: t.title })} ref={ref}>
      <div className={styles.fullBg} aria-hidden="true" style={art ? undefined : { background: coverGradient(t.title) }}>
        {art ? <img src={art} alt="" /> : null}
      </div>
      <div className={styles.fullTop}>
        <button type="button" className={styles.fullClose} onClick={onClose} aria-label={tr("minimize")} data-autofocus="">
          <Icon name="chevronDown" size={22} strokeWidth={2.4} />
        </button>
        <Link href={`/t/${t.id}`} className={styles.fullLink} onClick={onClose}>
          {tr("seePage")}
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
              {t.servant ? (
                <>
                  <Link href={`/serviteurs/${t.servant.slug}`} onClick={onClose}>
                    {t.servant.displayName}
                  </Link>
                  {" · "}
                  {t.servant.type.name}
                </>
              ) : (
                <>
                  {t.preacher ? (
                    <Link href={`/p/${t.preacher.id}`} onClick={onClose}>
                      {t.preacher.name}
                    </Link>
                  ) : null}
                  {t.preacher ? " · " : null}
                  <Link href={`/e/${org.slug}`} onClick={onClose}>
                    {org.acronym ?? org.name}
                  </Link>
                </>
              )}
            </p>
          </div>

          <TestimonyPromptCard teachingId={t.id} onChoose={launcher.open} dark />
          {launcher.sheet}

          <Seekbar dark />
          <TranscriptPanel />

          <div className={styles.fullControls}>
            <button type="button" className={styles.fullCtl} onClick={() => skip(-15)} aria-label={tr("back15")}>
              <Icon name="back15" size={30} />
            </button>
            <button type="button" className={styles.fullPlay} onClick={toggle} aria-label={p.playing ? tr("pause") : tr("play")} data-loading={p.loading || undefined}>
              <Icon name={p.playing ? "pause" : "play"} size={40} />
            </button>
            <button type="button" className={styles.fullCtl} onClick={() => skip(15)} aria-label={tr("forward15")}>
              <Icon name="fwd15" size={30} />
            </button>
          </div>

          <div className={styles.fullVolume}>
            <button type="button" className={styles.fullSmall} onClick={toggleMute} aria-label={p.muted ? tr("unmute") : tr("mute")}>
              <Icon name={p.muted || p.volume === 0 ? "mute" : "volume"} size={18} />
            </button>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={p.muted ? 0 : p.volume}
              onChange={(e) => setVolume(Number(e.target.value))}
              aria-label={tr("volume")}
              className={styles.volRange}
              style={{ ["--vol" as string]: `${(p.muted ? 0 : p.volume) * 100}%` }}
            />
          </div>

          <div className={styles.fullTools}>
            <TestimonyButton teachingId={t.id} dark />
            <SpeedMenu />
            <AudioLangMenu />
            <SubtitleMenu />
            <TranscriptButton className={styles.fullSmall} />
            <SleepMenu />
            <DataSaverMenu />
            <PipButton className={styles.fullSmall} />
            {t.mediaKind === "VIDEO" ? (
              <button
                type="button"
                className={styles.fullSmall}
                onClick={() => void setAudioOnly(p.mode === "video")}
                aria-pressed={p.mode === "audio"}
                aria-label={p.mode === "audio" ? tr("showVideo") : tr("audioOnlyLong")}
                title={p.mode === "audio" ? tr("showVideo") : tr("audioOnly")}
              >
                <Icon name={p.mode === "audio" ? "video" : "headphones"} size={18} />
              </button>
            ) : null}
            <button type="button" className={styles.fullSmall} onClick={onStop} aria-label={tr("stop")}>
              <Icon name="close" size={18} />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
