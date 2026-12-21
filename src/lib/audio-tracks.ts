/**
 * Pistes audio d'un message (doublage humain ou automatique) : types du contrat de l'API et résolution de la source (testées).
 * Absent = seulement la version originale (hlsUrl / audioHlsUrl du message).
 */
import type { ContentLanguage, Teaching } from "./types";

export interface AudioTrack {
  language: ContentLanguage;
  label: string;
  original: boolean;
  dubbed: boolean;
  /** Doublage automatique : voix de synthèse (mention « Doublage automatique ») ; absent = voix enregistrée */
  automatic?: boolean;
  hlsUrl?: string | null;
  audioHlsUrl?: string | null;
}

export const isAudioLang = (v: unknown): v is ContentLanguage => v === "fr" || v === "en";

/** Pistes du message, version originale en premier ; sans `audioTracks`, l'original seul (liens existants). */
export function audioTracksOf(t: Pick<Teaching, "audioTracks" | "language" | "hlsUrl" | "audioHlsUrl">): AudioTrack[] {
  const given = t.audioTracks ?? [];
  if (given.length > 0) return [...given.filter((x) => x.original), ...given.filter((x) => !x.original)];
  const language = t.language ?? "fr";
  return [{ language, label: language === "en" ? "English" : "Français", original: true, dubbed: false, hlsUrl: t.hlsUrl ?? null, audioHlsUrl: t.audioHlsUrl ?? null }];
}

export function originalLangOf(t: Parameters<typeof audioTracksOf>[0]): ContentLanguage {
  return (audioTracksOf(t).find((x) => x.original) ?? audioTracksOf(t)[0]).language;
}

/** Piste doublée dans cette langue (jamais l'original). */
export function dubbedTrack(t: Pick<Teaching, "audioTracks">, lang: string | null | undefined): AudioTrack | null {
  if (!lang) return null;
  return (t.audioTracks ?? []).find((x) => x.language === lang && !x.original && x.dubbed) ?? null;
}

/**
 * Langue audio à jouer : celle choisie par le fidèle (mémorisée), sinon la langue du site, si une piste existe dans
 * cette langue ; sinon la version originale.
 */
export function resolveAudioLang(t: Parameters<typeof audioTracksOf>[0], siteLang: string, saved: string | null): ContentLanguage {
  const tracks = audioTracksOf(t);
  for (const want of [saved, siteLang]) {
    const hit = tracks.find((x) => x.language === want);
    if (hit) return hit.language;
  }
  return originalLangOf(t);
}

/** Libellé du menu : « Français (original) » / « English (doublé) » / « English (doublage automatique) ». */
export function audioTrackText(track: AudioTrack, tr: { original: string; dubbed: string; automatic: string }): string {
  return `${track.label} ${track.original ? tr.original : track.automatic ? tr.automatic : tr.dubbed}`;
}

/** Lien HLS d'une piste doublée selon le mode du lecteur ; null si la langue n'est pas doublée (→ original). */
export function dubbedHlsUrl(t: Pick<Teaching, "audioTracks" | "mediaKind">, mode: "audio" | "video", lang: string | null | undefined): string | null {
  const d = dubbedTrack(t, lang);
  if (!d) return null;
  if (t.mediaKind === "VIDEO") return (mode === "video" ? d.hlsUrl : d.audioHlsUrl) ?? null;
  return d.hlsUrl ?? d.audioHlsUrl ?? null;
}

/** Langues doublées (badge « Doublé EN » de la fiche). */
export function dubbedLangs(t: Pick<Teaching, "audioTracks">): ContentLanguage[] {
  return (t.audioTracks ?? []).filter((x) => x.dubbed && !x.original).map((x) => x.language);
}

/** Versions doublées de la fiche : langue et voix de synthèse ou non (« Doublage automatique EN »). */
export function dubbedVersions(t: Pick<Teaching, "audioTracks">): { language: ContentLanguage; automatic: boolean }[] {
  return (t.audioTracks ?? []).filter((x) => x.dubbed && !x.original).map((x) => ({ language: x.language, automatic: x.automatic === true }));
}
