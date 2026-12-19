/**
 * Sous-titres automatiques : types du contrat de l'API, parseur WebVTT léger et choix par défaut (testés).
 * Le fichier VTT est servi par notre API (même origine via le BFF) ; aucun domaine tiers.
 */
export type SubtitleLang = "fr" | "en";

export interface SubtitleTrack {
  language: SubtitleLang;
  label: string;
  /** Générés automatiquement (transcription) */
  auto: boolean;
  /** Traduits automatiquement depuis la langue du message */
  translated: boolean;
  /** Adresse de l'API, ex. « /api/v1/teachings/<id>/subtitles/fr.vtt » */
  url: string;
}

export interface Cue {
  start: number;
  end: number;
  text: string;
}

/** « 00:01:02.500 » ou « 01:02.500 » → secondes ; NaN si le format est invalide. */
function seconds(stamp: string): number {
  const m = /^(?:(\d+):)?(\d{1,2}):(\d{2})[.,](\d{1,3})$/.exec(stamp.trim());
  if (!m) return Number.NaN;
  return Number(m[1] ?? 0) * 3600 + Number(m[2]) * 60 + Number(m[3]) + Number(m[4].padEnd(3, "0")) / 1000;
}

const ENTITIES: Record<string, string> = { "&amp;": "&", "&lt;": "<", "&gt;": ">", "&nbsp;": " ", "&quot;": '"', "&#39;": "'" };

/** Lit un fichier WebVTT : ignore l'en-tête, les notes, les styles, les identifiants, les balises et les réglages de position. */
export function parseVtt(source: string): Cue[] {
  const blocks = source.replace(/^﻿/, "").replace(/\r\n?/g, "\n").split(/\n{2,}/);
  const cues: Cue[] = [];
  for (const block of blocks) {
    const lines = block.split("\n").filter((l, i, a) => !(i === a.length - 1 && l === ""));
    const at = lines.findIndex((l) => l.includes("-->"));
    if (at < 0 || /^(NOTE|STYLE|REGION)\b/.test(lines[0] ?? "")) continue;
    const [from, rest = ""] = lines[at].split("-->");
    const start = seconds(from);
    const end = seconds(rest.trim().split(/\s+/)[0] ?? "");
    if (!Number.isFinite(start) || !Number.isFinite(end) || end <= start) continue;
    const text = lines
      .slice(at + 1)
      .join("\n")
      .replace(/<[^>]*>/g, "")
      .replace(/&(?:amp|lt|gt|nbsp|quot|#39);/g, (e) => ENTITIES[e] ?? e)
      .trim();
    if (text) cues.push({ start, end, text });
  }
  return cues.sort((a, b) => a.start - b.start);
}

/** Ligne en cours (ou null) et les `count` suivantes, à la position `t` (secondes). */
export function transcriptWindow(cues: Cue[], t: number, count = 2): { current: Cue | null; next: Cue[] } {
  let lo = 0;
  let hi = cues.length - 1;
  let idx = -1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    if (cues[mid].start <= t) {
      idx = mid;
      lo = mid + 1;
    } else hi = mid - 1;
  }
  const current = idx >= 0 && t < cues[idx].end ? cues[idx] : null;
  return { current, next: cues.slice(idx + 1, idx + 1 + count) };
}

export type SubtitleChoice = SubtitleLang | "off";

export const isSubtitleChoice = (v: unknown): v is SubtitleChoice => v === "off" || v === "fr" || v === "en";

/**
 * Choix à appliquer : celui du fidèle (mémorisé) s'il existe encore ; sinon, activés dans la langue du site
 * si le message est dans une autre langue et que la piste existe, sinon désactivés.
 */
export function resolveSubtitleChoice(tracks: SubtitleTrack[], teachingLang: string | null | undefined, siteLang: string, saved: SubtitleChoice | null): SubtitleChoice {
  if (tracks.length === 0) return "off";
  if (saved === "off") return "off";
  if (saved && tracks.some((t) => t.language === saved)) return saved;
  const lang = teachingLang ?? "fr";
  const site = tracks.find((t) => t.language === siteLang);
  return lang !== siteLang && site ? site.language : "off";
}

/** Piste de la transcription (audio) : le choix actif, sinon la langue du site, sinon la première. */
export function transcriptTrack(tracks: SubtitleTrack[], choice: SubtitleChoice, siteLang: string): SubtitleTrack | null {
  if (choice !== "off") return tracks.find((t) => t.language === choice) ?? null;
  return tracks.find((t) => t.language === siteLang) ?? tracks[0] ?? null;
}

/** Chemin du BFF pour une adresse de l'API (« /api/v1/teachings/… » → « teachings/… »). */
export const subtitlePath = (url: string) => url.replace(/^\/?api\/v\d+\//, "").replace(/^\//, "");
