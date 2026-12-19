/**
 * Données locales non sensibles : identifiant anonyme d'appareil, reprise de lecture des
 * visiteurs, recherches récentes, préférences. Jamais de jeton ici.
 */
import { isDataMode, type DataMode } from "./hls-rules";
import { isSubtitleChoice, type SubtitleChoice } from "../subtitles";
import { newestProgress } from "../playback-rules";
import { newVisitSeed, seedFromCookieString } from "../visit-seed";

const K = {
  device: "ecl.deviceId",
  progress: "ecl.progress",
  recent: "ecl.recentSearches",
  theme: "ecl.theme",
  likes: "ecl.guestLikes",
  liveAlerts: "ecl.liveAlerts",
  dataMode: "ecl.dataMode",
  heard: "ecl.heard",
  prompted: "ecl.testimonyPrompted",
  payChannel: "ecl.payChannel",
};

function read<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

function write(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Stockage plein ou navigation privée : sans conséquence
  }
}

/** Identifiant anonyme stable (8 à 128 caractères, lettres/chiffres/-/_ : format attendu par l'API). */
export function getDeviceId(): string {
  let id: string | null = null;
  try {
    id = localStorage.getItem(K.device);
  } catch {
    // ignoré
  }
  if (id && /^[\w-]{8,128}$/.test(id)) return id;
  const rnd =
    typeof crypto !== "undefined" && "randomUUID" in crypto
      ? crypto.randomUUID()
      : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;
  id = `web-${rnd}`;
  try {
    localStorage.setItem(K.device, id);
  } catch {
    // ignoré
  }
  return id;
}

export interface LocalProgress {
  positionSec: number;
  durationSec: number | null;
  completed: boolean;
  updatedAt: string;
  /** Copie minimale pour l'étagère « Reprendre » des visiteurs */
  title?: string;
  coverUrl?: string | null;
  preacher?: string | null;
  mediaKind?: string | null;
}

const MAX_LOCAL = 200;

export function getAllProgress(): Record<string, LocalProgress> {
  return read<Record<string, LocalProgress>>(K.progress, {});
}

export function getLocalProgress(id: string): LocalProgress | null {
  return getAllProgress()[id] ?? null;
}

export function saveLocalProgress(id: string, p: LocalProgress) {
  const all = getAllProgress();
  const merged = newestProgress(all[id] ?? null, p) ?? p;
  all[id] = { ...all[id], ...merged };
  const entries = Object.entries(all).sort((a, b) => b[1].updatedAt.localeCompare(a[1].updatedAt));
  write(K.progress, Object.fromEntries(entries.slice(0, MAX_LOCAL)));
}

export function removeLocalProgress(id: string) {
  const all = getAllProgress();
  delete all[id];
  write(K.progress, all);
}

export function getRecentSearches(): string[] {
  return read<string[]>(K.recent, []);
}

export function addRecentSearch(q: string) {
  const t = q.trim();
  if (!t) return;
  const list = [t, ...getRecentSearches().filter((x) => x.toLowerCase() !== t.toLowerCase())].slice(0, 8);
  write(K.recent, list);
}

export function clearRecentSearches() {
  write(K.recent, []);
}

export type ThemePref = "system" | "light" | "dark";
export function getThemePref(): ThemePref {
  const v = read<string>(K.theme, "system");
  return v === "light" || v === "dark" ? v : "system";
}
export function setThemePref(v: ThemePref) {
  write(K.theme, v);
}

// ── « Me prévenir » : églises dont le fidèle veut être averti quand un live commence ──
const alertListeners = new Set<() => void>();
const EMPTY_ALERTS: string[] = [];
let alertsCache: { raw: string | null; list: string[] } | null = null;

/** Liste locale des églises à surveiller (identifiants d'organisation). Référence stable tant qu'elle ne change pas. */
export function getLiveAlertOrgs(): string[] {
  let raw: string | null = null;
  try {
    raw = localStorage.getItem(K.liveAlerts);
  } catch {
    return EMPTY_ALERTS;
  }
  if (alertsCache && alertsCache.raw === raw) return alertsCache.list;
  let list = EMPTY_ALERTS;
  try {
    const parsed: unknown = raw ? JSON.parse(raw) : [];
    if (Array.isArray(parsed)) list = parsed.filter((x): x is string => typeof x === "string").slice(0, 200);
  } catch {
    // Valeur abîmée : on repart d'une liste vide
  }
  alertsCache = { raw, list };
  return list;
}

export function setLiveAlertOrgs(list: string[]) {
  write(K.liveAlerts, list.slice(-200));
  alertListeners.forEach((l) => l());
}

export function subscribeLiveAlerts(l: () => void): () => void {
  alertListeners.add(l);
  const onStorage = (e: StorageEvent) => e.key === K.liveAlerts && l();
  window.addEventListener("storage", onStorage);
  return () => {
    alertListeners.delete(l);
    window.removeEventListener("storage", onStorage);
  };
}

/** Graine de la visite en cours (cookie posé par le proxy) ; à défaut, une graine gardée en mémoire pour la page. */
let fallbackSeed: string | null = null;
export function getVisitSeed(): string {
  const fromCookie = typeof document !== "undefined" ? seedFromCookieString(document.cookie) : null;
  return fromCookie ?? (fallbackSeed ??= newVisitSeed());
}

/** Choix des sous-titres mémorisé (« off », « fr » ou « en ») ; null tant que le fidèle n'a rien choisi. */
export function getSubtitlePref(): SubtitleChoice | null {
  const v = read<unknown>("ecl.subtitles", null);
  return isSubtitleChoice(v) ? v : null;
}
export function saveSubtitlePref(choice: SubtitleChoice) {
  write("ecl.subtitles", choice);
}

/** Langue audio choisie (« fr » ou « en »), globale ; null tant que le fidèle n'a rien choisi. */
export function getAudioLangPref(): string | null {
  const v = read<unknown>("ecl.audioLang", null);
  return v === "fr" || v === "en" ? v : null;
}
export function saveAudioLangPref(lang: string) {
  write("ecl.audioLang", lang);
}

/** Réglage « Économie de data » du lecteur (Auto par défaut). */
export function getDataMode(): DataMode {
  const v = read<unknown>(K.dataMode, "auto");
  return isDataMode(v) ? v : "auto";
}
export function saveDataMode(mode: DataMode) {
  write(K.dataMode, mode);
}

// ── Temps réellement écouté par message (secondes de média) ──
const MAX_HEARD = 100;

export function getHeardSec(teachingId: string): number {
  return Math.max(0, Math.floor(read<Record<string, number>>(K.heard, {})[teachingId] ?? 0));
}

export function saveHeardSec(teachingId: string, sec: number) {
  const all = read<Record<string, number>>(K.heard, {});
  delete all[teachingId]; // le plus récent à la fin
  all[teachingId] = Math.floor(sec);
  const keys = Object.keys(all);
  for (const k of keys.slice(0, Math.max(0, keys.length - MAX_HEARD))) delete all[k];
  write(K.heard, all);
}

// ── Relance « Ce message vous a parlé ? » : une seule par message et par fidèle ──
export function wasTestimonyPrompted(key: string): boolean {
  return Boolean(read<Record<string, number>>(K.prompted, {})[key]);
}

export function markTestimonyPrompted(key: string) {
  const all = read<Record<string, number>>(K.prompted, {});
  all[key] = Date.now();
  const entries = Object.entries(all).sort((a, b) => a[1] - b[1]);
  write(K.prompted, Object.fromEntries(entries.slice(-500)));
}

/** Dernier moyen de paiement choisi (agrégateur PSP), pour le présélectionner la fois suivante. */
export function getLastPayChannel(): string | null {
  const v = read<unknown>(K.payChannel, null);
  return typeof v === "string" && v ? v : null;
}
export function saveLastPayChannel(code: string) {
  write(K.payChannel, code);
}
