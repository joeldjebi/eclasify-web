/**
 * Lecteur unique du site (audio et vidéo), vivant hors de React pour survivre aux navigations.
 * - Un <audio> et un <video> créés une seule fois ; la vidéo est « déplacée » dans l'hôte
 *   d'affichage le plus prioritaire (page de la prédication, sinon mini-lecteur).
 * - Reprise : position locale toutes les 5 s (visiteurs et fidèles) ; fidèle connecté :
 *   PUT /me/progress au plus toutes les 15 s, et immédiatement à la pause, au saut et à la fin.
 * - Visiteurs : écoute qualifiée via POST /catalog/teachings/:id/listens/qualify (deviceId).
 * - Media Session API (écran verrouillé, touches multimédia), minuteur de sommeil.
 * - HLS adaptatif : natif sur Safari, sinon hls.js chargé à la demande ; sans `hlsUrl` ou si le HLS
 *   échoue au démarrage, repli silencieux sur les fichiers m4a / mp4 d'avant (même position).
 *   Réglage « Économie de data » (Auto / Économie / Qualité max), mémorisé.
 */
import { rt, runtimeLocale } from "@/i18n/runtime";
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
import { audioTracksOf, isAudioLang, originalLangOf, resolveAudioLang } from "../audio-tracks";
import type { Teaching } from "../types";
import type Hls from "hls.js";
import { loadHls } from "./hls-loader";
import { isPipActive } from "./pip";
import {
  chooseEngine,
  directUrlFor,
  effectiveMode,
  hlsUrlFor,
  isSafariBrowser,
  levelPolicy,
  readNetworkHints,
  type DataMode,
  type Engine,
} from "./hls-rules";
import { api, getSession } from "./session";
import { getAudioLangPref, getDataMode, getDeviceId, getHeardSec, getLocalProgress, saveAudioLangPref, saveDataMode, saveHeardSec, saveLocalProgress } from "./storage";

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
  error: string | null;
  /** Réglage « Économie de data » (mémorisé) */
  dataMode: DataMode;
  /** Langue audio jouée (version originale ou doublage) ; null sans lecture */
  audioLang: string | null;
  /** Moteur de lecture de la source en cours */
  engine: Engine | null;
  /** Variante HLS en cours de lecture (hls.js seulement) : hauteur 0 = audio */
  level: { height: number; bitrate: number } | null;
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
  dataMode: "auto",
  audioLang: null,
  engine: null,
  level: null,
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
  // Sortie de l'image dans l'image : la vidéo rejoint l'hôte courant (page ou mini-lecteur)
  videoEl.addEventListener("leavepictureinpicture", () => placeVideo());
  videoEl.addEventListener("webkitpresentationmodechanged", () => {
    if (!isPipActive(videoEl)) placeVideo();
  });
  for (const el of [audioEl, videoEl]) wire(el);
  state = { ...state, dataMode: getDataMode() };
  // Le navigateur signale un changement de réseau (ou d'économiseur de données) : en Auto, on s'adapte
  const conn = (navigator as Navigator & { connection?: EventTarget }).connection;
  conn?.addEventListener?.("change", () => applyPolicyToAll());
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
  // Vidéo détachée (image dans l'image) : la déplacer fermerait la fenêtre flottante. On la
  // replace à la sortie de la fenêtre (voir ensureElements).
  if (isPipActive(videoEl)) return;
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

/**
 * Temps réellement écouté du message en cours (secondes de média, donc ×2 à la vitesse 2) :
 * somme des avancées régulières de la position ; un saut (curseur déplacé), une pause ou un
 * retour en arrière ne comptent pas. Cumulé d'une visite à l'autre (stockage local) et recalé
 * sur le cumul du serveur (réponse de PUT /me/progress). Envoyé comme `listenedSec`.
 */
const heard = { id: "", base: 0, session: 0, lastPos: -1 };

function heardFor(id: string) {
  if (heard.id !== id) {
    heard.id = id;
    heard.base = getHeardSec(id);
    heard.session = 0;
    heard.lastPos = -1;
  }
}

/** Secondes de média réellement écoutées pour ce message (0 s'il n'est pas en cours). */
export function getHeardSecFor(id: string): number {
  if (heard.id !== id) return getHeardSec(id);
  return Math.floor(heard.base + heard.session);
}

function trackHeard(el: HTMLMediaElement) {
  const t = state.current;
  if (!t) return;
  heardFor(t.id);
  if (el.paused || el.seeking) {
    heard.lastPos = -1;
    return;
  }
  const pos = el.currentTime;
  if (heard.lastPos >= 0) {
    const d = pos - heard.lastPos;
    // Une avancée normale entre deux événements dépasse rarement 1 s de média par seconde de vitesse
    if (d > 0 && d <= 1.5 + el.playbackRate) heard.session += d;
  }
  heard.lastPos = pos;
}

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
    trackHeard(el);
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
  el.addEventListener("seeking", () => {
    if (el === media()) heard.lastPos = -1;
  });
  el.addEventListener("pause", () => {
    if (el !== media()) return;
    heard.lastPos = -1;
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
  el.addEventListener("loadeddata", () => {
    const r = runtimes.get(el);
    if (r) r.started = true;
  });
  el.addEventListener("error", () => {
    if (el !== media() || !state.current) return;
    const r = runtimes.get(el);
    // hls.js gère ses propres erreurs (événement ERROR) ; le natif qui échoue au départ se replie
    if (r?.engine === "hlsjs") return;
    if (r?.engine === "native" && !r.started) {
      fallbackDirect(el);
      return;
    }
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
    await attachSource(el, { ...state.current, ...fresh }, state.mode, pos);
    if (state.current?.id !== id) return;
    await el.play();
  } catch {
    set({ playing: false, loading: false, error: rt("Player.interrupted") });
  } finally {
    recovering = false;
  }
}

function saveLocal(force = false) {
  const t = state.current;
  const el = media();
  if (!t || !el) return;
  lastLocalSave = Date.now();
  heardFor(t.id);
  if (heard.session > 0) saveHeardSec(t.id, heard.base + heard.session);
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

function syncServer(force: boolean, completed = false): Promise<void> | undefined {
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
  heardFor(t.id);
  const sent = Math.floor(heard.base + heard.session);
  return api<{ listenedSec?: number }>(`me/progress/${t.id}`, {
    method: "PUT",
    body: { positionSec, durationSec, listenedSec: sent, ...(completed ? { completed: true } : {}), updatedAt: new Date().toISOString() },
    auth: true,
  })
    .then((res) => {
      // Le serveur connaît peut-être plus (autre appareil, visite précédente) : on se recale dessus
      const known = res?.listenedSec ?? 0;
      if (heard.id === t.id && known > sent) heard.base += known - sent;
    })
    .catch(() => undefined);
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

/** Envoie tout de suite la position et le temps écoulé (avant de vérifier le droit de témoigner). */
export async function flushProgressNow(): Promise<void> {
  await syncServer(true);
}

function flush(force: boolean) {
  saveLocal();
  syncServer(force);
}

/** Pour les tests. */
export function __resetPlayerForTests() {
  qualifiedSent = new Set();
  listenedSec = 0;
  heard.id = "";
  heard.base = 0;
  heard.session = 0;
  heard.lastPos = -1;
  lastServerSync = 0;
}

// ── Commandes ─────────────────────────────────────────────

/** Le fidèle veut-il que ça joue ? (le chargement de hls.js ou un changement de source met l'élément en pause) */
let wantPlay = false;

// ── Sources : HLS (natif ou hls.js) avec repli ─────────────

interface Runtime {
  hls: Hls | null;
  engine: Engine;
  /** Numéro de la source : une réponse tardive d'un ancien chargement est ignorée */
  gen: number;
  /** Premières données reçues : après cela, une erreur n'est plus un « échec au démarrage » */
  started: boolean;
  mediaRetries: number;
  netRetries: number;
  timer: ReturnType<typeof setTimeout> | null;
  teaching: Teaching | null;
  mode: "audio" | "video";
}
const runtimes = new Map<HTMLMediaElement, Runtime>();
/** Délai au-delà duquel un HLS qui n'a rien reçu est abandonné au profit du fichier direct. */
export const HLS_START_TIMEOUT_MS = 15_000;

function runtimeOf(el: HTMLMediaElement): Runtime {
  let r = runtimes.get(el);
  if (!r) {
    r = { hls: null, engine: "direct", gen: 0, started: false, mediaRetries: 0, netRetries: 0, timer: null, teaching: null, mode: "audio" };
    runtimes.set(el, r);
  }
  return r;
}

function teardown(el: HTMLMediaElement) {
  const r = runtimeOf(el);
  if (r.timer) clearTimeout(r.timer);
  r.timer = null;
  if (r.hls) {
    r.hls.destroy();
    r.hls = null;
  }
}

/** Libère un élément (plus de téléchargement) : par exemple l'image quand on passe en audio seul. */
function release(el: HTMLMediaElement) {
  const r = runtimeOf(el);
  r.gen++;
  teardown(el);
  el.removeAttribute("src");
  el.load();
}

function applyPolicy(hls: Hls, live = false) {
  const mode = effectiveMode(state.dataMode, readNetworkHints());
  const { cap, start } = levelPolicy(
    mode,
    hls.levels.map((l) => ({ height: l.height, width: l.width, bitrate: l.bitrate })),
  );
  hls.autoLevelCapping = cap;
  hls.startLevel = start;
  // Plafond abaissé en cours de lecture : on descend tout de suite (transition sans coupure)
  if (cap >= 0 && hls.currentLevel > cap) hls.nextLevel = cap;
  // Qualité max choisie en cours de lecture : on monte tout de suite, sans attendre l'adaptation
  if (live && mode === "max") hls.nextLevel = hls.levels.length - 1;
}

function applyPolicyToAll() {
  for (const r of runtimes.values()) if (r.hls && r.hls.levels.length) applyPolicy(r.hls, true);
}

/** Abandonne le HLS et lit le fichier historique, à la même position, sans message d'erreur. */
function fallbackDirect(el: HTMLMediaElement) {
  const r = runtimeOf(el);
  const t = r.teaching;
  if (!t) return;
  const pos = el.currentTime || (el === media() ? time.position : 0);
  r.gen++;
  teardown(el);
  r.engine = "direct";
  // Le fichier historique est la version originale : l'état le dit (jamais une langue silencieusement différente)
  if (el === media()) set({ engine: "direct", level: null, audioLang: originalLangOf(t) });
  const url = directUrlFor(t, r.mode);
  if (!url) return;
  el.src = url;
  if (pos > 0) el.currentTime = pos;
  if (wantPlay || !el.paused) void el.play().catch(() => undefined);
}

/**
 * Branche la source de `t` sur `el`, à `startAt` secondes. Renvoie false s'il n'y a aucune source.
 * Natif (Safari) : `el.src = master.m3u8`. Sinon hls.js (chargé ici, à la demande). Sans HLS ou si
 * hls.js n'est pas disponible : fichier historique.
 */
export async function attachSource(el: HTMLMediaElement, t: Teaching, mode: "audio" | "video", startAt: number): Promise<boolean> {
  const r = runtimeOf(el);
  r.gen++;
  const gen = r.gen;
  teardown(el);
  r.started = false;
  r.mediaRetries = 0;
  r.netRetries = 0;
  r.teaching = t;
  r.mode = mode;
  const hlsUrl = hlsUrlFor(t, mode, state.audioLang);
  const direct = directUrlFor(t, mode);
  let engine: Engine = "direct";
  let HlsCtor: typeof Hls | null = null;
  if (hlsUrl) {
    const nativeHls = !!el.canPlayType("application/vnd.apple.mpegurl");
    const safari = isSafariBrowser(navigator.userAgent);
    if (!(nativeHls && safari)) {
      HlsCtor = await loadHls();
      if (gen !== r.gen) return true;
    }
    engine = chooseEngine({ hlsUrl, nativeHls, safari, hlsJsSupported: !!HlsCtor?.isSupported() });
  }
  if (engine === "direct" && !direct) {
    if (el === media()) set({ engine: null, level: null });
    return false;
  }
  r.engine = engine;
  if (el === media()) set({ engine, level: null });

  if (engine === "hlsjs" && HlsCtor && hlsUrl) {
    startHlsJs(el, HlsCtor, hlsUrl, startAt, gen);
    return true;
  }
  const url = engine === "native" ? hlsUrl : direct;
  if (!url) return false;
  el.src = url;
  if (startAt > 0) el.currentTime = startAt;
  if (engine === "native") armStartTimeout(el, gen);
  return true;
}

function armStartTimeout(el: HTMLMediaElement, gen: number) {
  const r = runtimeOf(el);
  if (r.timer) clearTimeout(r.timer);
  r.timer = setTimeout(() => {
    if (r.gen === gen && !r.started) fallbackDirect(el);
  }, HLS_START_TIMEOUT_MS);
}

function startHlsJs(el: HTMLMediaElement, HlsCtor: typeof Hls, url: string, startAt: number, gen: number) {
  const r = runtimeOf(el);
  const saver = effectiveMode(state.dataMode, readNetworkHints()) === "saver";
  const hls = new HlsCtor({
    startPosition: startAt > 0 ? startAt : -1,
    // Économie : on ne précharge pas loin devant (moins de données perdues si le fidèle s'arrête)
    maxBufferLength: saver ? 15 : 30,
    capLevelToPlayerSize: false,
  });
  r.hls = hls;
  const markStarted = () => {
    r.started = true;
    if (r.timer) clearTimeout(r.timer);
    r.timer = null;
  };
  hls.on(HlsCtor.Events.MANIFEST_PARSED, () => applyPolicy(hls));
  hls.on(HlsCtor.Events.LEVEL_SWITCHED, (_e, d) => {
    const l = hls.levels[d.level];
    if (l && el === media()) set({ level: { height: l.height || 0, bitrate: l.bitrate } });
  });
  hls.on(HlsCtor.Events.FRAG_BUFFERED, markStarted);
  hls.on(HlsCtor.Events.ERROR, (_e, data) => {
    if (r.gen !== gen || !data.fatal) return;
    if (!r.started) {
      fallbackDirect(el);
      return;
    }
    if (data.type === HlsCtor.ErrorTypes.MEDIA_ERROR && r.mediaRetries++ < 2) {
      hls.recoverMediaError();
      return;
    }
    const code = data.response?.code;
    if (data.type === HlsCtor.ErrorTypes.NETWORK_ERROR && code !== 403 && code !== 404 && code !== 410 && r.netRetries++ < 3) {
      hls.startLoad();
      return;
    }
    // Jeton ou lien expiré, ou erreur persistante : on relit la fiche pour de nouveaux liens
    void recoverFromError();
  });
  armStartTimeout(el, gen);
  hls.attachMedia(el);
  hls.loadSource(url);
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
  // Vidéo YouTube : elle se lit sur sa fiche, avec le lecteur YouTube intégré
  if (teaching.youtube) {
    pause();
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination -- module hors composant, sans routeur
    if (window.location.pathname !== `/t/${teaching.id}`) window.location.assign(`/t/${teaching.id}`);
    return;
  }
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
    audioLang: null,
    queue: (opts.queue ?? state.queue).filter((q) => q.id !== teaching.id && !q.youtube),
    loading: true,
    error: null,
  });
  setTime({ position: 0, duration: teaching.durationSec ?? 0, buffered: 0 });
  if (!teaching.streamUrl && !teaching.videoUrl && !teaching.hlsUrl) {
    try {
      full = await api<Teaching>(`catalog/teachings/${teaching.id}`);
    } catch {
      set({ loading: false, error: rt("Player.unavailable") });
      return;
    }
    if (state.current?.id !== teaching.id) return;
  }
  const mode: "audio" | "video" = full.mediaKind === "VIDEO" && (full.videoUrl || full.hlsUrl) && !opts.audioOnly ? "video" : "audio";
  const audioLang = resolveAudioLang(full, runtimeLocale(), getAudioLangPref());
  if (!hlsUrlFor(full, mode, audioLang) && !directUrlFor(full, mode)) {
    set({ current: full, loading: false, error: rt("Player.noFile") });
    return;
  }
  set({ current: full, mode, audioLang });
  const el = media()!;
  el.playbackRate = state.rate;
  el.muted = state.muted;
  el.volume = state.volume;

  const local = getLocalProgress(full.id);
  const best = newestProgress(local, opts.serverProgress ?? null);
  const start = opts.startAt ?? resumePosition(best?.positionSec, best?.durationSec ?? full.durationSec);
  if (start > 0) showNotice(rt("Player.resumeAt", { time: formatClock(start) }));
  setTime({ position: start });
  lastServerSync = 0;
  listenedSec = 0;
  wantPlay = opts.autoplay !== false;
  updateMediaSession(full);
  placeVideo();
  const ok = await attachSource(el, full, mode, start);
  if (state.current?.id !== full.id) return;
  if (!ok) {
    set({ loading: false, error: rt("Player.noFile") });
    return;
  }
  if (opts.autoplay === false) {
    set({ loading: false });
    return;
  }
  try {
    await el.play();
  } catch (e) {
    // Source remplacée pendant le démarrage (repli HLS → fichier) : la nouvelle source relance la lecture
    if ((e as Error)?.name === "AbortError") return;
    // Lecture automatique refusée par le navigateur : le fidèle touchera Lecture
    set({ playing: false, loading: false });
  }
}

export function resume() {
  const el = media();
  if (!el || !state.current) return;
  wantPlay = true;
  void el.play().catch((e) => (e as Error)?.name !== "AbortError" && set({ playing: false }));
}

export function pause() {
  moveResumeUntil = 0;
  wantPlay = false;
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
  const wasPlaying = from ? !from.paused || wantPlay : false;
  from?.pause();
  set({ mode: nextMode, level: null });
  const to = media();
  if (!to || (!hlsUrlFor(t, nextMode, state.audioLang) && !directUrlFor(t, nextMode))) return;
  // L'autre élément est libéré : plus aucune donnée n'est téléchargée pour l'image
  if (from && from !== to) release(from);
  to.playbackRate = state.rate;
  placeVideo();
  const ok = await attachSource(to, t, nextMode, pos);
  if (!ok || media() !== to) return;
  setTime({ position: pos });
  wantPlay = wasPlaying;
  if (wasPlaying) await to.play().catch(() => undefined);
}

/**
 * « Langue audio » : mémorise le choix (global) et, si un message est en cours, recharge la source de cette langue
 * à la même position, dans le même état (lecture/pause) et à la même vitesse. L'écoute en cours n'est pas recomptée.
 */
export async function setAudioLang(lang: string) {
  if (!isAudioLang(lang)) return;
  saveAudioLangPref(lang);
  const t = state.current;
  if (!t || lang === state.audioLang || !audioTracksOf(t).some((x) => x.language === lang)) return;
  const el = media();
  if (!el) return;
  const pos = el.currentTime || time.position;
  const wasPlaying = !el.paused || wantPlay;
  el.pause();
  set({ audioLang: lang, level: null });
  el.playbackRate = state.rate;
  const ok = await attachSource(el, t, state.mode, pos);
  if (!ok || media() !== el || state.current?.id !== t.id) return;
  setTime({ position: pos });
  wantPlay = wasPlaying;
  if (wasPlaying) await el.play().catch(() => undefined);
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
  wantPlay = false;
  for (const el of [audioEl, videoEl]) {
    if (el) {
      el.pause();
      release(el);
    }
  }
  clearSleep();
  set({ current: null, playing: false, loading: false, queue: [], error: null, engine: null, level: null, audioLang: null });
  setTime({ position: 0, duration: 0, buffered: 0 });
  if (typeof navigator !== "undefined" && "mediaSession" in navigator) navigator.mediaSession.metadata = null;
}

/** Mettre à jour J'aime dans le lecteur sans recharger. */
export function patchCurrent(patch: Partial<Teaching>) {
  if (state.current) set({ current: { ...state.current, ...patch } });
}

// ── Économie de data ──────────────────────────────────────

/** Auto / Économie / Qualité max : mémorisé, appliqué tout de suite à la lecture en cours. */
export function setDataMode(mode: DataMode) {
  ensureElements();
  saveDataMode(mode);
  set({ dataMode: mode });
  applyPolicyToAll();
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
    showNotice(rt("Player.sleepDone"));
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
