"use client";
/** Sous-titres : choix mémorisé (partagé entre les menus), chargement du VTT à la demande (en cache) et pistes natives de la vidéo. */
import { useEffect, useState, useSyncExternalStore } from "react";
import { type Cue, parseVtt, subtitlePath, type SubtitleChoice, type SubtitleTrack } from "../subtitles";
import { apiText } from "./session";
import { getSubtitlePref, saveSubtitlePref } from "./storage";

let pref: SubtitleChoice | null | undefined;
const listeners = new Set<() => void>();
const current = (): SubtitleChoice | null => (pref === undefined ? (pref = getSubtitlePref()) : pref);

export function setSubtitlePref(choice: SubtitleChoice) {
  pref = choice;
  saveSubtitlePref(choice);
  listeners.forEach((l) => l());
}
/** Pour les tests : oublie le choix en mémoire. */
export function __resetSubtitlePref() {
  pref = undefined;
  listeners.forEach((l) => l());
}

export function useSubtitlePref(): SubtitleChoice | null {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    current,
    () => null,
  );
}

const cache = new Map<string, Cue[]>();
export const __clearSubtitleCache = () => cache.clear();

/** Lignes d'une piste ; le fichier n'est demandé que si `track` est fourni (sous-titres ou transcription activés). */
export function useCues(track: SubtitleTrack | null): { cues: Cue[]; loading: boolean; error: boolean } {
  const url = track?.url ?? null;
  const [loaded, setLoaded] = useState<{ url: string; cues: Cue[]; error: boolean } | null>(null);
  useEffect(() => {
    if (!url || cache.has(url)) return;
    const ctl = new AbortController();
    apiText(subtitlePath(url), ctl.signal)
      .then((text) => {
        const cues = parseVtt(text);
        cache.set(url, cues);
        setLoaded({ url, cues, error: false });
      })
      .catch((e) => (e as Error)?.name !== "AbortError" && setLoaded({ url, cues: [], error: true }));
    return () => ctl.abort();
  }, [url]);
  if (!url) return { cues: [], loading: false, error: false };
  const cached = cache.get(url);
  if (cached) return { cues: cached, loading: false, error: false };
  if (loaded?.url === url) return { cues: loaded.cues, loading: false, error: loaded.error };
  return { cues: [], loading: true, error: false };
}

let managed: TextTrack | null = null;

/** Affiche les lignes sur la vidéo (piste de texte native : plein écran et PiP compris) ; `null` les retire. */
export function applyVideoCues(video: HTMLVideoElement | null, track: { label: string; language: string } | null, cues: Cue[]) {
  if (!video || typeof VTTCue === "undefined") return;
  if (!managed || !Array.from(video.textTracks).includes(managed)) managed = video.addTextTrack("subtitles", track?.label ?? "Sous-titres", track?.language ?? "fr");
  const t = managed;
  if (!t) return;
  for (const c of Array.from(t.cues ?? [])) t.removeCue(c);
  if (!track) {
    t.mode = "disabled";
    return;
  }
  for (const c of cues) t.addCue(new VTTCue(c.start, c.end, c.text));
  t.mode = "showing";
}
