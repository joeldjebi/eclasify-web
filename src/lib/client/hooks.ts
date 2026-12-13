"use client";
import { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import { messageOf } from "../errors";
import {
  getPlayerState,
  getServerPlayerState,
  getServerTimeState,
  getTimeState,
  subscribePlayer,
  subscribeTime,
} from "./player";
import { api } from "./session";
import { getServerSession, getSession, subscribe } from "./session";

export function useSession() {
  return useSyncExternalStore(subscribe, getSession, getServerSession);
}

export function usePlayer() {
  return useSyncExternalStore(subscribePlayer, getPlayerState, getServerPlayerState);
}

export function usePlayerTime() {
  return useSyncExternalStore(subscribeTime, getTimeState, getServerTimeState);
}

/** Chargement côté navigateur via le BFF, relancé quand `path` ou la session change. */
export function useApi<T>(path: string | null, deps: unknown[] = []) {
  const session = useSession();
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState<boolean>(!!path);
  const [nonce, setNonce] = useState(0);
  const reload = useCallback(() => setNonce((n) => n + 1), []);

  useEffect(() => {
    if (!path || session.status === "unknown") return;
    const ctrl = new AbortController();
    let alive = true;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- état de chargement d'une requête
    setLoading(true);
    api<T>(path, { signal: ctrl.signal })
      .then((d) => {
        if (!alive) return;
        setData(d);
        setError(null);
      })
      .catch((e) => {
        if (!alive || (e as Error)?.name === "AbortError") return;
        setError(messageOf(e));
      })
      .finally(() => alive && setLoading(false));
    return () => {
      alive = false;
      ctrl.abort();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [path, session.status, nonce, ...deps]);

  return { data, error, loading: loading && !data, reload, setData };
}

/** Vrai après l'hydratation (évite les écarts serveur/navigateur pour localStorage). */
export function useMounted() {
  return useSyncExternalStore(
    () => () => undefined,
    () => true,
    () => false,
  );
}
