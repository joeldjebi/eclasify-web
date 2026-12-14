"use client";
/**
 * Lives côté navigateur : listes mises à jour en temps réel, permission des notifications,
 * églises à surveiller (abonnements du compte + choix locaux « Me prévenir »).
 */
import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import { alertOrgIds, applyEventToLive, applyLiveEvent, isLivePublic, sortLives, toggleId, type LivePublic } from "../lives";
import type { Follows } from "../types";
import { useApi, useSession } from "./hooks";
import { subscribeLives } from "./realtime";
import { api } from "./session";
import { getLiveAlertOrgs, setLiveAlertOrgs, subscribeLiveAlerts } from "./storage";

/** Heure courante rafraîchie régulièrement (libellés « aujourd'hui 18 h », fenêtre des programmés). */
export function useNow(intervalMs = 60_000): Date {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), intervalMs);
    return () => clearInterval(t);
  }, [intervalMs]);
  return now;
}

/**
 * Liste de lives tenue à jour : rechargée à l'affichage (les pages publiques sont en cache),
 * puis à chaque événement temps réel et après une reconnexion.
 * `path` : chemin de l'API via le relais (`lives`, `organizations/<id>/lives`) ; `orgId` filtre les événements.
 */
export function useLiveList(initial: LivePublic[], path: string, orgId?: string): { items: LivePublic[]; synced: boolean } {
  const [state, setState] = useState(() => ({ items: sortLives(initial), synced: false }));
  useEffect(() => {
    let alive = true;
    const reload = () =>
      api<{ items?: unknown[] }>(path)
        .then((r) => {
          if (alive && Array.isArray(r?.items)) setState({ items: sortLives(r.items.filter(isLivePublic)), synced: true });
        })
        .catch(() => undefined);
    void reload();
    const off = subscribeLives((ev) => setState((st) => ({ items: applyLiveEvent(st.items, ev, orgId), synced: st.synced })), reload);
    return () => {
      alive = false;
      off();
    };
  }, [path, orgId]);
  return state;
}

/** Un live affiché seul : bascule tout seul (programmé → en direct → terminé). */
export function useLive(initial: LivePublic): LivePublic {
  const [live, setLive] = useState(initial);
  useEffect(() => {
    let alive = true;
    const reload = () =>
      api<unknown>(`lives/${encodeURIComponent(initial.id)}`)
        .then((l) => {
          if (alive && isLivePublic(l)) setLive(l);
        })
        .catch(() => undefined);
    void reload();
    const off = subscribeLives((ev) => setLive((l) => applyEventToLive(l, ev)), reload);
    return () => {
      alive = false;
      off();
    };
  }, [initial.id]);
  return live;
}

// ── Permission des notifications ─────────────────────────────

export type NotifPermission = "unsupported" | "default" | "granted" | "denied";

function readPermission(): NotifPermission {
  if (typeof window === "undefined" || !("Notification" in window)) return "unsupported";
  return Notification.permission;
}

const permListeners = new Set<() => void>();
function subscribePermission(l: () => void) {
  permListeners.add(l);
  // Le fidèle peut changer l'autorisation dans les réglages du navigateur
  let status: PermissionStatus | null = null;
  navigator.permissions
    ?.query({ name: "notifications" as PermissionName })
    .then((s) => {
      status = s;
      s.onchange = l;
    })
    .catch(() => undefined);
  return () => {
    permListeners.delete(l);
    if (status) status.onchange = null;
  };
}

export function useNotificationPermission(): NotifPermission {
  return useSyncExternalStore(subscribePermission, readPermission, () => "unsupported");
}

/** Demande l'autorisation — uniquement après un geste du fidèle (bouton « Me prévenir »). */
export async function askNotificationPermission(): Promise<NotifPermission> {
  const current = readPermission();
  if (current === "unsupported" || current !== "default") return current;
  try {
    await Notification.requestPermission();
  } catch {
    // Navigateur ancien ou refus silencieux
  }
  permListeners.forEach((l) => l());
  return readPermission();
}

// ── Églises à surveiller ─────────────────────────────

const NO_ALERTS: string[] = [];

export function useLocalAlertOrgs(): string[] {
  return useSyncExternalStore(subscribeLiveAlerts, getLiveAlertOrgs, () => NO_ALERTS);
}

export function setLocalAlert(orgId: string, on: boolean) {
  setLiveAlertOrgs(toggleId(getLiveAlertOrgs(), orgId, on));
}

/** Églises suivies par le compte (si connecté) + églises choisies localement. */
export function useAlertOrgIds(): Set<string> {
  const s = useSession();
  const follows = useApi<Follows>(s.status === "authenticated" ? "me/follows" : null);
  const local = useLocalAlertOrgs();
  const followed = s.status === "authenticated" ? (follows.data?.organizations ?? []).map((o) => o.id) : NO_ALERTS;
  const key = `${followed.join(",")}|${local.join(",")}`;
  // eslint-disable-next-line react-hooks/exhaustive-deps -- la clé résume les deux listes
  return useMemo(() => alertOrgIds(followed, local), [key]);
}
