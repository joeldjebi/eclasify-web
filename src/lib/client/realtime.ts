/**
 * Temps réel (Socket.IO, namespace `/realtime` sur l'hôte de l'API, chemin `/socket.io`).
 * Une seule connexion partagée par onglet, ouverte au premier abonné et fermée au dernier.
 * Connexion anonyme : les événements des lives sont publics et diffusés à tous.
 * La bibliothèque n'est chargée qu'à la demande (pas de poids sur les pages sans temps réel).
 */
import type { Socket } from "socket.io-client";
import { API_URL } from "../config";
import { LIVE_EVENT_NAMES, realtimeOrigin, toLiveEvent, type LiveEvent } from "../lives";

type LiveListener = (ev: LiveEvent) => void;
type ReconnectListener = () => void;

const liveListeners = new Set<LiveListener>();
const reconnectListeners = new Set<ReconnectListener>();
let socket: Socket | null = null;
let connecting: Promise<void> | null = null;
let closeTimer: ReturnType<typeof setTimeout> | null = null;

function dispatch(name: string, payload: unknown) {
  const ev = toLiveEvent(name, payload);
  if (!ev) return;
  liveListeners.forEach((l) => {
    try {
      l(ev);
    } catch {
      // Un abonné en erreur ne doit pas priver les autres
    }
  });
}

function open() {
  if (socket || connecting || typeof window === "undefined") return;
  const origin = realtimeOrigin(API_URL);
  if (!origin) return;
  connecting = import("socket.io-client")
    .then(({ io }) => {
      if (liveListeners.size === 0 && reconnectListeners.size === 0) return;
      const s = io(`${origin}/realtime`, {
        path: "/socket.io",
        transports: ["websocket", "polling"],
        withCredentials: false,
        reconnectionDelayMax: 30_000,
      });
      for (const name of LIVE_EVENT_NAMES) s.on(name, (payload: unknown) => dispatch(name, payload));
      // Après une coupure, les abonnés rechargent la liste (événements manqués)
      s.io.on("reconnect", () => reconnectListeners.forEach((l) => l()));
      socket = s;
    })
    .catch(() => undefined)
    .finally(() => {
      connecting = null;
    });
}

function maybeClose() {
  if (liveListeners.size > 0 || reconnectListeners.size > 0) return;
  if (closeTimer) clearTimeout(closeTimer);
  // Délai : une navigation démonte puis remonte souvent les abonnés
  closeTimer = setTimeout(() => {
    closeTimer = null;
    if (liveListeners.size > 0 || reconnectListeners.size > 0) return;
    socket?.disconnect();
    socket = null;
  }, 5_000);
}

/** S'abonne aux événements des lives. Renvoie la fonction de désabonnement. */
export function subscribeLives(listener: LiveListener, onReconnect?: ReconnectListener): () => void {
  liveListeners.add(listener);
  if (onReconnect) reconnectListeners.add(onReconnect);
  if (closeTimer) {
    clearTimeout(closeTimer);
    closeTimer = null;
  }
  open();
  return () => {
    liveListeners.delete(listener);
    if (onReconnect) reconnectListeners.delete(onReconnect);
    maybeClose();
  };
}
