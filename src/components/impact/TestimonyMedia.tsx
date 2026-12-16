"use client";
import { useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { formatClock } from "@/lib/format";
import { waveformBars, type TestimonyMedia as Media } from "@/lib/testimony";
import { Icon } from "../Icon";
import styles from "./Impact.module.css";

/**
 * Petit lecteur d'une note vocale : bouton lecture / pause, forme d'onde simple qui se remplit
 * pendant l'écoute (toucher la forme d'onde déplace la lecture), puis la durée.
 */
export function VoicePlayer({ media, who }: { media: Media; who: string }) {
  const tr = useTranslations("Testimonies");
  const ref = useRef<HTMLAudioElement>(null);
  const [playing, setPlaying] = useState(false);
  const [pos, setPos] = useState(0);
  const total = media.durationSec ?? 0;
  const bars = waveformBars(media.id);
  const ratio = total > 0 ? Math.min(1, pos / total) : 0;

  const toggle = () => {
    const el = ref.current;
    if (!el) return;
    if (el.paused) void el.play().catch(() => setPlaying(false));
    else el.pause();
  };
  const seek = (e: React.MouseEvent<HTMLElement>) => {
    const el = ref.current;
    if (!el || !total) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const r = Math.max(0, Math.min(1, (e.clientX - rect.left) / Math.max(1, rect.width)));
    el.currentTime = r * total;
    setPos(el.currentTime);
  };

  return (
    <div className={styles.voice} data-testid="voice-player">
      <audio
        ref={ref}
        src={media.url ?? undefined}
        preload="none"
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onEnded={() => {
          setPlaying(false);
          setPos(0);
        }}
        onTimeUpdate={(e) => setPos(e.currentTarget.currentTime)}
      />
      <button type="button" className={styles.voiceBtn} onClick={toggle} aria-label={playing ? tr("voicePause") : tr("voicePlay", { who })}>
        <Icon name={playing ? "pause" : "play"} size={20} />
      </button>
      <div className={styles.wave} onClick={seek} role="presentation" aria-hidden="true">
        {bars.map((h, i) => (
          <span key={i} className={`${styles.waveBar} ${(i + 0.5) / bars.length <= ratio ? styles.waveOn : ""}`} style={{ height: `${Math.round(h * 100)}%` }} />
        ))}
      </div>
      <span className={styles.voiceTime}>{formatClock(playing || pos > 0 ? Math.floor(pos) : total)}</span>
    </div>
  );
}

/**
 * Carte verticale d'une vidéo de témoignage : image d'aperçu et bouton lecture ; un toucher
 * ouvre la vidéo en plein écran (lecture automatique, Échap pour fermer).
 */
export function VideoCard({ media, who }: { media: Media; who: string }) {
  const tr = useTranslations("Testimonies");
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" className={styles.vcard} onClick={() => setOpen(true)} aria-label={tr("videoPlay", { who })} data-testid="video-card">
        {media.url ? <video className={styles.vcardVideo} src={`${media.url}#t=0.1`} preload="metadata" muted playsInline tabIndex={-1} aria-hidden="true" /> : null}
        <span className={styles.vcardPlay}>
          <Icon name="play" size={26} />
        </span>
        {media.durationSec ? <span className={styles.vcardTime}>{formatClock(media.durationSec)}</span> : null}
      </button>
      {open ? <VideoFullscreen media={media} who={who} onClose={() => setOpen(false)} /> : null}
    </>
  );
}

/** Lecture plein écran (fenêtre modale) d'une vidéo verticale. */
function VideoFullscreen({ media, who, onClose }: { media: Media; who: string; onClose: () => void }) {
  const tr = useTranslations("Testimonies");
  const closeRef = useRef(onClose);
  useEffect(() => {
    closeRef.current = onClose;
  });
  useEffect(() => {
    const before = document.activeElement as HTMLElement | null;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") closeRef.current();
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = overflow;
      before?.focus?.();
    };
  }, []);
  if (typeof document === "undefined") return null;
  return createPortal(
    <div className={styles.fsBackdrop} role="dialog" aria-modal="true" aria-label={tr("videoOf", { who })} onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <button type="button" className={styles.fsClose} onClick={onClose} aria-label={tr("videoClose")} data-autofocus="" autoFocus>
        <Icon name="close" size={20} strokeWidth={2.4} />
      </button>
      <video className={styles.fsVideo} src={media.url ?? undefined} controls autoPlay playsInline data-testid="fullscreen-video" />
    </div>,
    document.body,
  );
}

/** Note vocale ou vidéo d'un témoignage publié ; rien pour un témoignage écrit ou un fichier pas encore prêt. */
export function TestimonyMediaView({ media, who }: { media: Media | null | undefined; who: string }) {
  if (!media || !media.url) return null;
  return media.format === "VIDEO" ? <VideoCard media={media} who={who} /> : <VoicePlayer media={media} who={who} />;
}
