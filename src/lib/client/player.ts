/**
 * Lecteur unique du site (audio et vidéo), vivant hors de React pour survivre aux navigations.
 * - Un <audio> et un <video> créés une seule fois ; la vidéo est « déplacée » dans l'hôte
 *   d'affichage le plus prioritaire (page de la prédication, sinon mini-lecteur).
 * - Reprise : position locale toutes les 5 s (visiteurs et fidèles) ; fidèle connecté :
 *   PUT /me/progress au plus toutes les 15 s, et immédiatement à la pause, au saut et à la fin.
 * - Visiteurs : écoute qualifiée via POST /catalog/teachings/:id/listens/qualify (deviceId).
 * - Media Session API (écran verrouillé, touches multimédia), minuteur de sommeil.
 */
import { formatClock } from "../format";
import {
  isFinished,
  isQualified,
  LOCAL_SAVE_INTERVAL_MS,
  newestProgress,
  resumePosition,
  shouldSyncNow,
  SKIP_SEC,
} from "../playback-rules";
import type { Teaching } from "../types";
import { api, getSession } from "./session";
import { getDeviceId, getLocalProgress, saveLocalProgress } from "./storage";

export type SleepTimer = { kind: "minutes"; endsAt: number; minutes: number } | { kind: "episode" } | null;

export interface PlayerState {
  current: Teaching | null;
  queue: Teaching[];
  /** "video" : image affichée ; "audio" : son seul (audio ou vidéo en « Audio seul ») */
  mode: "audio" | "video";
  playing: boolean;
  loading: boolean;
  rate: number;
  muted: boolean;
  volume: number;
  sleep: SleepTimer;
  /** Message doux à afficher (ex. « Reprise à 12:34 ») */
  notice: string | null;
  /** Le fidèle a ouvert le lecteur vidéo en grand (mini → page) */
  error: string | null;
}

export interface TimeState {
  position: number;
  duration: number;
  buffered: number;
}

type Listener = () => void;

let state: PlayerState = {
  current: null,
  queue: [],
  mode: "audio",
  playing: false,
  loading: false,
  rate: 1,
  muted: false,
  volume: 1,
  sleep: null,
  notice: null,
  error: null,
};
let time: TimeState = { position: 0, duration: 0, buffered: 0 };

const stateListeners = new Set<Listener>();
const timeListeners = new Set<Listener>();

export const getPlayerState = () => state;
export const getTimeState = () => time;
const SERVER_PLAYER: PlayerState = { ...state };
const SERVER_TIME: TimeState = { ...time };
export const getServerPlayerState = () => SERVER_PLAYER;
export const getServerTimeState = () => SERVER_TIME;

export function subscribePlayer(l: Listener) {
  stateListeners.add(l);
  return () => stateListeners.delete(l);
}
export function subscribeTime(l: Listener) {
  timeListeners.add(l);
  return () => timeListeners.delete(l);
}

function set(patch: Partial<PlayerState>) {
  state = { ...state, ...patch };
  stateListeners.forEach((l) => l());
}
function setTime(patch: Partial<TimeState>) {
  time = { ...time, ...patch };
  timeListeners.forEach((l) => l());
}

// ── Éléments média ─────────────────────────────────────────

let audioEl: HTMLAudioElement | null = null;
let videoEl: HTMLVideoElement | null = null;
let parking: HTMLDivElement | null = null;

function ensureElements() {
  if (typeof window === "undefined" || audioEl) return;
  audioEl = new Audio();
  audioEl.preload = "metadata";
  videoEl = document.createElement("video");
  videoEl.preload = "metadata";
  videoEl.playsInline = true;
  videoEl.setAttribute("playsinline", "");
  videoEl.className = "ecl-video";
  parking = document.createElement("div");
  parking.style.cssText = "position:fixed;width:1px;height:1px;left:-10px;top:-10px;overflow:hidden;";
  parking.setAttribute("aria-hidden", "true");
  document.body.appendChild(parking);
  parking.appendChild(videoEl);
  for (const el of [audioEl, videoEl]) wire(el);
  window.addEventListener("pagehide", () => flush(true));
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden") flush(true);
  });
}

function media(): HTMLMediaElement | null {
  if (!audioEl || !videoEl) return null;
  return state.mode === "video" ? videoEl : audioEl;
}

export function getVideoElement(): HTMLVideoElement | null {
  ensureElements();
  return videoEl;
}

// Hôtes vidéo : la page de la prédication (priorité 2) et le mini-lecteur (priorité 1)
const hosts = new Map<HTMLElement, number>();

export function registerVideoHost(el: HTMLElement, priority: number) {
  hosts.set(el, priority);
  placeVideo();
  return () => {
    hosts.delete(el);
    placeVideo();
  };
}

function placeVideo() {
  ensureElements();
  if (!videoEl || !parking) return;
  let best: HTMLElement | null = null;
  let bestP = -1;
  for (const [el, p] of hosts) {
    if (el.isConnected && p > bestP) {
      best = el;
      bestP = p;
    }
  }
  const target = best ?? parking;
  if (videoEl.parentElement !== target) {
    const wasPlaying = state.playing && state.mode === "video";
    if (wasPlaying) moveResumeUntil = Date.now() + 1500;
    target.appendChild(videoEl);
    // Un média retiré du document (changement de page) est mis en pause par le navigateur : on relance
    if (wasPlaying && videoEl.paused) void videoEl.play().catch(() => undefined);
  }
}

/** Fenêtre pendant laquelle une pause est due au déplacement de la vidéo (et non au fidèle). */
let moveResumeUntil = 0;

// ── Suivi d'écoute ─────────────────────────────────────────

let lastLocalSave = 0;
let lastServerSync = 0;
let listenedSec = 0;
let lastTick = 0;
let qualifiedSent = new Set<string>();
let sleepTimeout: ReturnType<typeof setTimeout> | null = null;
let noticeTimeout: ReturnType<typeof setTimeout> | null = null;

function showNotice(text: string) {
  set({ notice: text });
  if (noticeTimeout) clearTimeout(noticeTimeout);
  noticeTimeout = setTimeout(() => set({ notice: null }), 3500);
}

function wire(el: HTMLMediaElement) {
  el.addEventListener("timeupdate", () => {
    if (el !== media()) return;
    const now = Date.now();
    if (!el.paused && lastTick) listenedSec += Math.min(2, (now - lastTick) / 1000);
    lastTick = el.paused ? 0 : now;
    setTime({ position: el.currentTime, duration: finiteOr(el.duration, state.current?.durationSec ?? 0) });
    if (now - lastLocalSave >= LOCAL_SAVE_INTERVAL_MS) saveLocal();
    syncServer(false);
    maybeQualify();
    updatePositionState();
  });
  el.addEventListener("progress", () => {
    if (el !== media()) return;
    try {
      const b = el.buffered;
      setTime({ buffered: b.length ? b.end(b.length - 1) : 0 });
    } catch {
      // ignoré
    }
  });
  el.addEventListener("loadedmetadata", () => {
    if (el !== media()) return;
    setTime({ duration: finiteOr(el.duration, state.current?.durationSec ?? 0) });
  });
  el.addEventListener("play", () => {
    if (el !== media()) return;
    lastTick = Date.now();
    set({ playing: true, error: null });
    setMediaSessionState("playing");
  });
  el.addEventListener("playing", () => el === media() && set({ loading: false }));
  el.addEventListener("waiting", () => el === media() && set({ loading: true }));
  el.addEventListener("pause", () => {
    if (el !== media()) return;
    if (el === videoEl && Date.now() < moveResumeUntil && !el.ended) {
      void el.play().catch(() => set({ playing: false }));
      return;
    }
    lastTick = 0;
    set({ playing: false });
    setMediaSessionState("paused");
    saveLocal();
    syncServer(true);
  });
  el.addEventListener("ended", () => {
    if (el !== media()) return;
    set({ playing: false });
    saveLocal(true);
    syncServer(true, true);
    sendListen();
    if (state.sleep?.kind === "episode") {
      clearSleep();
      return;
    }
    void next();
  });
  el.addEventListener("error", () => {
    if (el !== media() || !state.current) return;
    void recoverFromError();
  });
}

function finiteOr(v: number, fallback: number) {
  return Number.isFinite(v) && v > 0 ? v : fallback;
}

let recovering = false;
/** Lien signé expiré (6 h) ou réseau coupé : on recharge la fiche et on reprend au même endroit. */
async function recoverFromError() {
  if (recovering || !state.current) return;
  recovering = true;
  const id = state.current.id;
  const pos = time.position;
  try {
    const fresh = await api<Teaching>(`catalog/teachings/${id}`);
    if (state.current?.id !== id) return;
    set({ current: { ...state.current, ...fresh } });
    const el = media();
    if (!el) return;
    el.src = sourceFor(fresh, state.mode) ?? "";
    el.currentTime = pos;
    await el.play();
  } catch {
    set({ playing: false, loading: false, error: "La lecture s'est interrompue. Touchez Lecture pour reprendre." });
  } finally {
    recovering = false;
  }
}

function saveLocal(force = false) {
  const t = state.current;
  const el = media();
  if (!t || !el) return;
  lastLocalSave = Date.now();
  const positionSec = Math.floor(el.currentTime || 0);
  if (!force && positionSec < 1) return;
  const durationSec = Math.floor(finiteOr(el.duration, t.durationSec ?? 0)) || null;
  saveLocalProgress(t.id, {
    positionSec,
    durationSec,
    completed: isFinished(positionSec, durationSec),
    updatedAt: new Date().toISOString(),
    title: t.title,
    coverUrl: t.coverUrl ?? null,
    preacher: t.preacher?.name ?? null,
    mediaKind: t.mediaKind,
  });
}

function syncServer(force: boolean, completed = false) {
  const t = state.current;
  const el = media();
  if (!t || !el) return;
  if (getSession().status !== "authenticated") return;
  const now = Date.now();
  if (!shouldSyncNow(lastServerSync, now, force)) return;
  const positionSec = Math.floor(el.currentTime || 0);
  if (positionSec < 1 && !completed) return;
  lastServerSync = now;
  const durationSec = Math.floor(finiteOr(el.duration, t.durationSec ?? 0)) || undefined;
  void api(`me/progress/${t.id}`, {
    method: "PUT",
    body: { positionSec, durationSec, ...(completed ? { completed: true } : {}), updatedAt: new Date().toISOString() },
    auth: true,
  }).catch(() => undefined);
}

function maybeQualify() {
  const t = state.current;
  const el = media();
  if (!t || !el) return;
  if (getSession().status === "authenticated") return; // PUT /me/progress qualifie déjà
  const day = new Date().toISOString().slice(0, 10);
  const key = `${t.id}:${day}`;
  if (qualifiedSent.has(key)) return;
  const pos = Math.floor(el.currentTime || 0);
  const dur = finiteOr(el.duration, t.durationSec ?? 0) || null;
  if (!isQualified(pos, dur)) return;
  qualifiedSent.add(key);
  void api(`catalog/teachings/${t.id}/listens/qualify`, {
    method: "POST",
    body: { positionSec: pos, deviceId: getDeviceId() },
  }).catch(() => qualifiedSent.delete(key));
}

/** Statistique d'écoute (secondes écoutées) en fin de session d'écoute. */
function sendListen() {
  const t = state.current;
  const el = media();
  if (!t || listenedSec < 5) return;
  const seconds = Math.round(listenedSec);
  listenedSec = 0;
  void api(`catalog/teachings/${t.id}/listens`, {
    method: "POST",
    body: { secondsListened: Math.min(seconds, 86_400), positionSec: Math.floor(el?.currentTime || 0), deviceId: getDeviceId() },
  }).catch(() => undefined);
}

function flush(force: boolean) {
  saveLocal();
  syncServer(force);
}

/** Pour les tests. */
export function __resetPlayerForTests() {
  qualifiedSent = new Set();
  listenedSec = 0;
  lastServerSync = 0;
}

// ── Commandes ─────────────────────────────────────────────

function sourceFor(t: Teaching, mode: "audio" | "video"): string | undefined {
  return mode === "video" ? t.videoUrl ?? t.streamUrl : t.streamUrl ?? t.videoUrl;
}

export interface PlayOptions {
  queue?: Teaching[];
  /** Position de départ imposée (sinon : reprise automatique) */
  startAt?: number;
  /** Position connue du serveur (historique du fidèle connecté) */
  serverProgress?: { positionSec: number; durationSec: number | null; updatedAt: string } | null;
  /** Ouvrir en son seul même pour une vidéo */
  audioOnly?: boolean;
  /** Ne pas lancer la lecture (préparer seulement) */
  autoplay?: boolean;
}

export async function play(teaching: Teaching, opts: PlayOptions = {}) {
  ensureElements();
  const prev = state.current;
  if (prev && prev.id === teaching.id) {
    if (opts.queue) set({ queue: opts.queue.filter((q) => q.id !== teaching.id) });
    if (opts.startAt !== undefined) seek(opts.startAt);
    resume();
    return;
  }
  if (prev) {
    flush(true);
    sendListen();
  }
  media()?.pause();

  let full = teaching;
  set({
    current: teaching,
    queue: opts.queue ? opts.queue.filter((q) => q.id !== teaching.id) : state.queue.filter((q) => q.id !== teaching.id),
    loading: true,
    error: null,
  });
  setTime({ position: 0, duration: teaching.durationSec ?? 0, buffered: 0 });
  if (!teaching.streamUrl && !teaching.videoUrl) {
    try {
      full = await api<Teaching>(`catalog/teachings/${teaching.id}`);
    } catch {
      set({ loading: false, error: "Ce message n'est pas disponible pour le moment. Réessayez dans un instant." });
      return;
    }
    if (state.current?.id !== teaching.id) return;
  }
  const mode: "audio" | "video" = full.mediaKind === "VIDEO" && full.videoUrl && !opts.audioOnly ? "video" : "audio";
  const src = sourceFor(full, mode);
  if (!src) {
    set({ current: full, loading: false, error: "Ce message n'a pas encore de fichier à écouter." });
    return;
  }
  set({ current: full, mode });
  const el = media()!;
  el.playbackRate = state.rate;
  el.muted = state.muted;
  el.volume = state.volume;
  el.src = src;

  const local = getLocalProgress(full.id);
  const best = newestProgress(local, opts.serverProgress ?? null);
  const start = opts.startAt ?? resumePosition(best?.positionSec, best?.durationSec ?? full.durationSec);
  if (start > 0) {
    el.currentTime = start;
    showNotice(`Reprise à ${formatClock(start)}`);
  }
  setTime({ position: start });
  lastServerSync = 0;
  listenedSec = 0;
  updateMediaSession(full);
  placeVideo();
  if (opts.autoplay === false) {
    set({ loading: false });
    return;
  }
  try {
    await el.play();
  } catch {
    // Lecture automatique refusée par le navigateur : le fidèle touchera Lecture
    set({ playing: false, loading: false });
  }
}

export function resume() {
  const el = media();
  if (!el || !state.current) return;
  void el.play().catch(() => set({ playing: false }));
}

export function pause() {
  moveResumeUntil = 0;
  media()?.pause();
}

export function toggle() {
  const el = media();
  if (!el) return;
  if (el.paused) resume();
  else pause();
}

export function seek(sec: number) {
  const el = media();
  if (!el) return;
  const dur = finiteOr(el.duration, state.current?.durationSec ?? 0);
  const target = Math.max(0, dur ? Math.min(sec, dur - 0.5) : sec);
  el.currentTime = target;
  setTime({ position: target });
  saveLocal();
  syncServer(true);
}

export function skip(delta: number = SKIP_SEC) {
  const el = media();
  if (!el) return;
  seek((el.currentTime || 0) + delta);
}

export function setRate(rate: number) {
  set({ rate });
  if (audioEl) audioEl.playbackRate = rate;
  if (videoEl) videoEl.playbackRate = rate;
}

export function toggleMute() {
  const muted = !state.muted;
  set({ muted });
  if (audioEl) audioEl.muted = muted;
  if (videoEl) videoEl.muted = muted;
}

export function setVolume(v: number) {
  const volume = Math.max(0, Math.min(1, v));
  set({ volume, muted: volume === 0 });
  for (const el of [audioEl, videoEl]) {
    if (el) {
      el.volume = volume;
      el.muted = volume === 0;
    }
  }
}

/** Passer une vidéo en son seul (ou revenir à l'image) à la même seconde. */
export async function setAudioOnly(audioOnly: boolean) {
  const t = state.current;
  if (!t || t.mediaKind !== "VIDEO") return;
  const nextMode = audioOnly ? "audio" : "video";
  if (nextMode === state.mode) return;
  const from = media();
  const pos = from?.currentTime ?? 0;
  const wasPlaying = from ? !from.paused : false;
  from?.pause();
  set({ mode: nextMode });
  const to = media();
  const src = sourceFor(t, nextMode);
  if (!to || !src) return;
  if (to.src !== src) to.src = src;
  to.playbackRate = state.rate;
  to.currentTime = pos;
  placeVideo();
  if (wasPlaying) await to.play().catch(() => undefined);
}

export async function next() {
  const [n, ...rest] = state.queue;
  if (!n) return;
  set({ queue: rest });
  await play(n, { queue: rest });
}

export function enqueue(items: Teaching[]) {
  const ids = new Set([state.current?.id, ...state.queue.map((q) => q.id)]);
  set({ queue: [...state.queue, ...items.filter((i) => !ids.has(i.id))] });
}

/** Arrêter et fermer le lecteur. */
export function close() {
  flush(true);
  sendListen();
  for (const el of [audioEl, videoEl]) {
    if (el) {
      el.pause();
      el.removeAttribute("src");
      el.load();
    }
  }
  clearSleep();
  set({ current: null, playing: false, loading: false, queue: [], error: null });
  setTime({ position: 0, duration: 0, buffered: 0 });
  if (typeof navigator !== "undefined" && "mediaSession" in navigator) navigator.mediaSession.metadata = null;
}

/** Mettre à jour J'aime dans le lecteur sans recharger. */
export function patchCurrent(patch: Partial<Teaching>) {
  if (state.current) set({ current: { ...state.current, ...patch } });
}

// ── Minuteur de sommeil ───────────────────────────────────

export function setSleep(minutes: number | "episode" | null) {
  if (sleepTimeout) clearTimeout(sleepTimeout);
  sleepTimeout = null;
  if (minutes === null) return set({ sleep: null });
  if (minutes === "episode") return set({ sleep: { kind: "episode" } });
  const endsAt = Date.now() + minutes * 60_000;
  sleepTimeout = setTimeout(() => {
    pause();
    set({ sleep: null });
    showNotice("Minuteur terminé : lecture en pause. Bonne nuit !");
  }, minutes * 60_000);
  set({ sleep: { kind: "minutes", endsAt, minutes } });
}

function clearSleep() {
  if (sleepTimeout) clearTimeout(sleepTimeout);
  sleepTimeout = null;
  set({ sleep: null });
}

// ── Media Session (écran verrouillé, touches multimédia) ───

function updateMediaSession(t: Teaching) {
  if (typeof navigator === "undefined" || !("mediaSession" in navigator)) return;
  const art = [t.coverUrl, t.coverWideUrl].filter((u): u is string => !!u);
  try {
    navigator.mediaSession.metadata = new MediaMetadata({
      title: t.title,
      artist: t.preacher?.name ?? t.branch.organization.name,
      album: t.series?.title ?? t.branch.organization.name,
      artwork: art.map((src) => ({ src, sizes: "512x512", type: "image/jpeg" })),
    });
    const ms = navigator.mediaSession;
    ms.setActionHandler("play", () => resume());
    ms.setActionHandler("pause", () => pause());
    ms.setActionHandler("seekbackward", (d) => skip(-(d.seekOffset ?? SKIP_SEC)));
    ms.setActionHandler("seekforward", (d) => skip(d.seekOffset ?? SKIP_SEC));
    ms.setActionHandler("seekto", (d) => d.seekTime !== undefined && seek(d.seekTime));
    ms.setActionHandler("nexttrack", state.queue.length ? () => void next() : null);
    ms.setActionHandler("stop", () => close());
  } catch {
    // Navigateur partiellement compatible : sans conséquence
  }
}

function setMediaSessionState(s: "playing" | "paused") {
  if (typeof navigator !== "undefined" && "mediaSession" in navigator) navigator.mediaSession.playbackState = s;
}

let lastPositionState = 0;
function updatePositionState() {
  if (typeof navigator === "undefined" || !("mediaSession" in navigator)) return;
  const now = Date.now();
  if (now - lastPositionState < 5000) return;
  lastPositionState = now;
  const el = media();
  if (!el || !Number.isFinite(el.duration) || el.duration <= 0) return;
  try {
    navigator.mediaSession.setPositionState({
      duration: el.duration,
      playbackRate: el.playbackRate,
      position: Math.min(el.currentTime, el.duration),
    });
  } catch {
    // ignoré
  }
}

/** Fusion à la connexion : positions du serveur → stockage local (la plus récente l'emporte). */
export function mergeServerHistory(
  items: { id: string; title: string; coverUrl?: string | null; preacher: { name: string } | null; mediaKind: string | null; progress: { positionSec: number; durationSec: number | null; completed: boolean; updatedAt: string } }[],
) {
  for (const it of items) {
    saveLocalProgress(it.id, {
      ...it.progress,
      title: it.title,
      coverUrl: it.coverUrl ?? null,
      preacher: it.preacher?.name ?? null,
      mediaKind: it.mediaKind,
    });
  }
}

export function init() {
  ensureElements();
}
