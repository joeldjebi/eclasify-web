/**
 * Témoignages V2 : droit de témoigner (80 % réellement écoutés), formats écrit, voix et vidéo.
 * Règles pures et testées, alignées sur l'API (eclasify-back/docs/testimonies-v2.md).
 */

export const TESTIMONY_FORMATS = ["TEXT", "VOICE", "VIDEO"] as const;
export type TestimonyFormat = (typeof TESTIMONY_FORMATS)[number];
export type MediaFormat = Exclude<TestimonyFormat, "TEXT">;

/** Part du message à avoir écoutée pour témoigner. */
export const REQUIRED_PERCENT = 80;

/** Durées maximales d'enregistrement (secondes) : note vocale 2 min, vidéo 90 s. */
export const MAX_RECORD_SEC: Record<MediaFormat, number> = { VOICE: 120, VIDEO: 90 };

/** Un enregistrement très court n'est pas envoyé. */
export const MIN_RECORD_SEC = 2;

export type EligibilityReason = "ELIGIBLE" | "NOT_ENOUGH_LISTENED" | "STAFF";

export interface Eligibility {
  eligible: boolean;
  listenedPercent: number;
  requiredPercent: number;
  reason: EligibilityReason;
  hasTestimony: boolean;
  canClaimAttendance: boolean;
  /** Série seulement : l'épisode retenu */
  episode?: { id: string; title: string; episodeNumber: number | null; listenedPercent: number } | null;
}

export interface TestimonyMedia {
  id: string;
  format: MediaFormat;
  status: "UPLOADED" | "PROCESSING" | "READY" | "FAILED";
  durationSec: number | null;
  url: string | null;
}

/** « Encore X % à écouter » : pourcentage restant (jamais négatif). */
export function remainingPercent(e: Pick<Eligibility, "listenedPercent" | "requiredPercent"> | null | undefined): number {
  if (!e) return REQUIRED_PERCENT;
  return Math.max(0, e.requiredPercent - e.listenedPercent);
}

/** Le seuil de 80 % est-il atteint côté lecteur (secondes de média réellement écoutées) ? */
export function reachedThreshold(heardSec: number, durationSec: number | null | undefined): boolean {
  return !!durationSec && durationSec > 0 && heardSec >= durationSec * (REQUIRED_PERCENT / 100);
}

/** Part écoutée côté lecteur, en pourcentage entier (0 à 100). */
export function heardPercent(heardSec: number, durationSec: number | null | undefined): number {
  if (!durationSec || durationSec <= 0) return 0;
  return Math.min(100, Math.floor((heardSec / durationSec) * 100));
}

/** Clé de la relance « Ce message vous a parlé ? » : une seule fois par message et par fidèle. */
export const promptKey = (userId: string, teachingId: string) => `${userId}:${teachingId}`;

/** Le témoignage est-il à proposer maintenant ? (80 % écoutés, jamais relancé, pas de témoignage). */
export function shouldPrompt(input: { heardSec: number; durationSec: number | null | undefined; alreadyPrompted: boolean; hasTestimony: boolean }): boolean {
  return !input.alreadyPrompted && !input.hasTestimony && reachedThreshold(input.heardSec, input.durationSec);
}

/** Barres d'une forme d'onde simple, stable pour un identifiant donné (hauteurs de 0.25 à 1). */
export function waveformBars(seed: string, count = 36): number[] {
  let h = 2166136261;
  for (let i = 0; i < seed.length; i++) h = Math.imul(h ^ seed.charCodeAt(i), 16777619);
  const out: number[] = [];
  let a = h >>> 0;
  for (let i = 0; i < count; i++) {
    a = (Math.imul(a, 1664525) + 1013904223) >>> 0;
    const base = 0.25 + (a / 4294967296) * 0.75;
    // Enveloppe douce : plus bas aux extrémités
    const edge = Math.sin((Math.PI * (i + 0.5)) / count);
    out.push(Math.max(0.2, Math.min(1, base * (0.55 + 0.45 * edge))));
  }
  return out;
}

/** Type MIME accepté par l'API (sans paramètres de codec). */
export function baseMime(mime: string): string {
  return mime.split(";")[0].trim().toLowerCase();
}

/** Extension de fichier d'après le type enregistré. */
export function extensionFor(mime: string): string {
  const m = baseMime(mime);
  if (m.includes("webm")) return "webm";
  if (m.includes("mp4") || m.includes("m4a") || m.includes("aac")) return m.startsWith("video") ? "mp4" : "m4a";
  if (m.includes("ogg")) return "ogg";
  return m.startsWith("video") ? "mp4" : "m4a";
}

/** Le consentement est-il requis et donné ? (voix et vidéo seulement) */
export function consentProblem(format: TestimonyFormat, consent: boolean): boolean {
  return format !== "TEXT" && !consent;
}

/** L'anonymat n'existe pas pour la voix et la vidéo (l'API le refuse). */
export function canBeAnonymous(format: TestimonyFormat): boolean {
  return format === "TEXT";
}
