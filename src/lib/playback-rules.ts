/**
 * Règles de lecture, alignées sur l'API (src/playback/playback-rules.ts,
 * src/engagement/engagement-rules.ts) et sur l'app mobile.
 */

export const FINISHED_RATIO = 0.95;
export const FINISHED_TAIL_SEC = 5;

/** Terminé : 95 % de la durée ou moins de 5 s restantes. Sans durée : non terminé. */
export function isFinished(positionSec: number, durationSec: number | null | undefined): boolean {
  if (!durationSec || durationSec <= 0) return false;
  return positionSec >= durationSec * FINISHED_RATIO || durationSec - positionSec < FINISHED_TAIL_SEC;
}

/** Position de reprise : on repart du début si terminé ou si l'on n'avait pas dépassé 5 s. */
export function resumePosition(positionSec: number | null | undefined, durationSec: number | null | undefined): number {
  const p = Math.max(0, Math.floor(positionSec ?? 0));
  if (p < 5) return 0;
  if (isFinished(p, durationSec)) return 0;
  if (durationSec && p >= durationSec) return 0;
  return p;
}

/** Seuil d'écoute qualifiée (identique à l'API) : 25 % de la durée, plafonné à 10 min, plancher 30 s (ou la durée si plus courte). */
export function qualifyThresholdSec(durationSec: number | null | undefined): number {
  if (!durationSec || durationSec <= 0) return 600;
  const quarter = Math.ceil(durationSec * 0.25);
  const floor = Math.min(30, durationSec);
  return Math.min(600, Math.max(floor, quarter));
}

export function isQualified(positionSec: number, durationSec: number | null | undefined): boolean {
  return positionSec >= qualifyThresholdSec(durationSec);
}

/** Envoi au serveur au plus toutes les 15 s pendant la lecture (immédiat sur pause, saut, fin). */
export const SERVER_SYNC_INTERVAL_MS = 15_000;
/** Sauvegarde locale toutes les 5 s. */
export const LOCAL_SAVE_INTERVAL_MS = 5_000;

export function shouldSyncNow(lastSyncAt: number, now: number, force = false): boolean {
  return force || now - lastSyncAt >= SERVER_SYNC_INTERVAL_MS;
}

/** Fusion locale/serveur : la plus récente l'emporte. */
export function newestProgress<T extends { updatedAt: string }>(a: T | null | undefined, b: T | null | undefined): T | null {
  if (!a) return b ?? null;
  if (!b) return a;
  return new Date(a.updatedAt).getTime() >= new Date(b.updatedAt).getTime() ? a : b;
}

export const SPEEDS = [0.75, 1, 1.25, 1.5, 1.75, 2] as const;
export const SKIP_SEC = 15;
