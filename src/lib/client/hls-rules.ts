/**
 * Règles de lecture HLS (pures, testables) : choix du moteur, source, plafond de qualité.
 * Contrat : eclasify-back/docs/playback-hls.md.
 */
import { dubbedHlsUrl } from "../audio-tracks";
import type { Teaching } from "../types";

/** Réglage « Économie de data » du lecteur. */
export type DataMode = "auto" | "saver" | "max";
export const DATA_MODES: readonly DataMode[] = ["auto", "saver", "max"];
export const isDataMode = (v: unknown): v is DataMode => v === "auto" || v === "saver" || v === "max";

/** Hauteur maximale d'une vidéo en Économie (240p ou 360p, 360p si dispo : l'image reste lisible). */
export const SAVER_MAX_HEIGHT = 360;
/** Hauteur maximale en Auto sur une connexion 3G. */
export const SLOW_AUTO_MAX_HEIGHT = 360;

export type Engine = "native" | "hlsjs" | "direct";

/** Natif (Safari) > hls.js (MSE) > repli sur les fichiers actuels (sans message d'erreur). */
export function chooseEngine(input: {
  hlsUrl: string | null | undefined;
  /** `canPlayType("application/vnd.apple.mpegurl")` non vide */
  nativeHls: boolean;
  /** Navigateur d'Apple (Safari) : on lui laisse le HLS natif */
  safari: boolean;
  /** `Hls.isSupported()` (Media Source Extensions) */
  hlsJsSupported: boolean;
}): Engine {
  if (!input.hlsUrl) return "direct";
  if (input.nativeHls && input.safari) return "native";
  if (input.hlsJsSupported) return "hlsjs";
  if (input.nativeHls) return "native";
  return "direct";
}

export function isSafariBrowser(ua: string): boolean {
  return /safari/i.test(ua) && !/chrome|chromium|crios|fxios|edg|android|opr\//i.test(ua);
}

/** Lien HLS à lire pour ce mode : audio seul d'une vidéo = `audioHlsUrl`. */
export function hlsUrlFor(t: Teaching, mode: "audio" | "video", audioLang?: string | null): string | null {
  const dubbed = dubbedHlsUrl(t, mode, audioLang);
  if (dubbed) return dubbed;
  if (t.mediaKind === "VIDEO") return (mode === "video" ? t.hlsUrl : t.audioHlsUrl) ?? null;
  return t.hlsUrl ?? null;
}

/** Fichier historique (repli) : m4a / mp4 comme avant le HLS. */
export function directUrlFor(t: Teaching, mode: "audio" | "video"): string | undefined {
  return mode === "video" ? t.videoUrl ?? t.streamUrl : t.streamUrl ?? t.videoUrl;
}

export interface NetworkHints {
  saveData?: boolean;
  effectiveType?: string;
}

export function readNetworkHints(): NetworkHints {
  const c = (typeof navigator !== "undefined" ? (navigator as Navigator & { connection?: NetworkHints }).connection : undefined) ?? {};
  return { saveData: c.saveData, effectiveType: c.effectiveType };
}

/** Réglage effectif : en Auto, `saveData` et les réseaux 2G passent en Économie. */
export function effectiveMode(mode: DataMode, hints: NetworkHints): "saver" | "max" | "auto" | "slow" {
  if (mode !== "auto") return mode;
  if (hints.saveData || hints.effectiveType === "slow-2g" || hints.effectiveType === "2g") return "saver";
  if (hints.effectiveType === "3g") return "slow";
  return "auto";
}

export interface LevelInfo {
  height?: number;
  width?: number;
  bitrate: number;
  /** Pas de piste vidéo (audio seul) */
  audioOnly?: boolean;
}

/**
 * Plafond (indice dans les niveaux triés par débit croissant, -1 = aucun) et niveau de départ.
 * - saver : audio → niveau 0 (`light`) ; vidéo → plus haut niveau ≤ 360p (au moins le plus léger).
 * - slow (3G en Auto) : vidéo ≤ 360p ; audio inchangé.
 * - max : pas de plafond, départ au niveau le plus haut (l'adaptation reste active).
 * - auto : pas de plafond, départ choisi par hls.js.
 */
export function levelPolicy(
  mode: "saver" | "max" | "auto" | "slow",
  levels: readonly LevelInfo[],
): { cap: number; start: number } {
  if (levels.length === 0) return { cap: -1, start: -1 };
  const isAudio = levels.every((l) => !l.height);
  const heightCap = (maxH: number) => {
    let idx = 0;
    levels.forEach((l, i) => {
      if ((l.height ?? 0) > 0 && (l.height ?? 0) <= maxH) idx = i;
    });
    return idx;
  };
  switch (mode) {
    case "saver":
      return isAudio ? { cap: 0, start: 0 } : { cap: heightCap(SAVER_MAX_HEIGHT), start: 0 };
    case "slow":
      return isAudio ? { cap: -1, start: -1 } : { cap: heightCap(SLOW_AUTO_MAX_HEIGHT), start: 0 };
    case "max":
      return { cap: -1, start: levels.length - 1 };
    default:
      return { cap: -1, start: -1 };
  }
}
