"use client";
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useSyncExternalStore } from "react";
import { usePlayer, usePlayerTime } from "@/lib/client/hooks";
import { getVideoElement } from "@/lib/client/player";
import { applyVideoCues, setSubtitlePref, useCues, useSubtitlePref } from "@/lib/client/subtitles";
import { resolveSubtitleChoice, transcriptTrack, transcriptWindow, type SubtitleChoice, type SubtitleTrack } from "@/lib/subtitles";
import { Icon } from "../Icon";
import { Popover } from "./Menus";
import styles from "./Player.module.css";

/** Pistes du message en cours et choix appliqué (mémorisé, ou par défaut selon la langue du site). */
export function useSubtitles() {
  const p = usePlayer();
  const locale = useLocale();
  const saved = useSubtitlePref();
  const tracks = p.current?.subtitles ?? [];
  // On compare avec la langue AUDIO jouée (doublage compris), pas avec la langue d'origine du message
  const choice = resolveSubtitleChoice(tracks, p.audioLang ?? p.current?.language, locale, saved);
  return { tracks, choice, mode: p.mode, teachingId: p.current?.id ?? null };
}

function useLabel() {
  const t = useTranslations("Player.subtitles");
  return (s: SubtitleTrack) => `${s.label}${s.translated ? ` ${t("translated")}` : s.auto ? ` ${t("auto")}` : ""}`;
}

/** Applique les lignes sur la vidéo : le fichier n'est demandé que si une langue est active. */
export function SubtitleBinder() {
  const { tracks, choice, mode } = useSubtitles();
  const track = mode === "video" && choice !== "off" ? (tracks.find((s) => s.language === choice) ?? null) : null;
  const { cues } = useCues(track);
  useEffect(() => {
    if (track && cues.length === 0) return;
    applyVideoCues(getVideoElement(), track, cues);
  }, [track, cues]);
  return null;
}

/** Menu « Sous-titres » du lecteur vidéo : Désactivés / Français / English. */
export function SubtitleMenu({ up = true }: { up?: boolean }) {
  const t = useTranslations("Player.subtitles");
  const label = useLabel();
  const { tracks, choice, mode } = useSubtitles();
  if (mode !== "video" || tracks.length === 0) return null;
  const items: { value: SubtitleChoice; text: string }[] = [{ value: "off", text: t("off") }, ...tracks.map((s) => ({ value: s.language, text: label(s) }))];
  return (
    <Popover label={t("menu")} button={<Icon name="captions" size={20} className={choice !== "off" ? styles.activeIcon : undefined} />} up={up}>
      {(close) => (
        <>
          <p className={styles.popTitle}>{t("menu")}</p>
          {items.map((i) => (
            <button
              key={i.value}
              type="button"
              role="menuitemradio"
              aria-checked={choice === i.value}
              className={styles.popItem}
              onClick={() => {
                setSubtitlePref(i.value);
                close();
              }}
            >
              {i.text}
              {choice === i.value ? <Icon name="check" size={16} /> : null}
            </button>
          ))}
        </>
      )}
    </Popover>
  );
}

// Transcription (audio) : ouverte ou non, partagée entre le bouton et le panneau
let transcriptOpen = false;
const openListeners = new Set<() => void>();
const setTranscriptOpen = (v: boolean) => {
  transcriptOpen = v;
  openListeners.forEach((l) => l());
};
const useTranscriptOpen = () =>
  useSyncExternalStore(
    (l) => {
      openListeners.add(l);
      return () => openListeners.delete(l);
    },
    () => transcriptOpen,
    () => false,
  );
export const __resetTranscript = () => setTranscriptOpen(false);

/** Bouton « Transcription » (lecteur audio) ; absent sans piste ou en lecture vidéo. */
export function TranscriptButton({ className }: { className?: string }) {
  const t = useTranslations("Player.subtitles");
  const { tracks, mode } = useSubtitles();
  const open = useTranscriptOpen();
  if (mode !== "audio" || tracks.length === 0) return null;
  return (
    <button type="button" className={className} aria-pressed={open} aria-label={t("transcript")} title={t("transcript")} onClick={() => setTranscriptOpen(!open)}>
      <Icon name="captions" size={20} className={open ? styles.activeIcon : undefined} />
    </button>
  );
}

/** Ligne en cours, et les deux suivantes atténuées. Le fichier n'est demandé qu'une fois la transcription ouverte. */
export function TranscriptPanel() {
  const t = useTranslations("Player.subtitles");
  const locale = useLocale();
  const { tracks, choice, mode } = useSubtitles();
  const open = useTranscriptOpen();
  const track = open && mode === "audio" ? transcriptTrack(tracks, choice, locale) : null;
  const { cues, loading, error } = useCues(track);
  const time = usePlayerTime();
  if (!track) return null;
  const { current, next } = transcriptWindow(cues, time.position);
  return (
    <section className={styles.transcript} aria-label={t("transcript")} aria-live="polite">
      {loading ? <p className={styles.transcriptDim}>{t("loading")}</p> : null}
      {error ? <p className={styles.transcriptDim}>{t("error")}</p> : null}
      {!loading && !error ? (
        <>
          <p className={styles.transcriptNow}>{current?.text ?? "…"}</p>
          {next.map((c) => (
            <p key={c.start} className={styles.transcriptDim}>
              {c.text}
            </p>
          ))}
        </>
      ) : null}
    </section>
  );
}
