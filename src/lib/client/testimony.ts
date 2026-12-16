"use client";
/** Témoignages V2 côté navigateur : droit de témoigner, envoi de la voix et de la vidéo. */
import { baseMime, extensionFor, type Eligibility, type MediaFormat, type TestimonyFormat, type TestimonyMedia } from "../testimony";
import type { ImpactResult } from "../impact";
import { api } from "./session";

export const fetchEligibility = (teachingId: string, signal?: AbortSignal) =>
  api<Eligibility>(`teachings/${teachingId}/testimony-eligibility`, { auth: true, signal });

export const fetchSeriesEligibility = (seriesId: string, signal?: AbortSignal) =>
  api<Eligibility>(`series/${seriesId}/testimony-eligibility`, { auth: true, signal });

/** Envoie la note vocale ou la vidéo enregistrée (multipart) ; l'API vérifie type, taille et durée. */
export function uploadTestimonyMedia(format: MediaFormat, blob: Blob, mime = blob.type) {
  const fd = new FormData();
  fd.append("format", format);
  const type = baseMime(mime) || (format === "VIDEO" ? "video/webm" : "audio/webm");
  fd.append("file", new File([blob], `temoignage.${extensionFor(type)}`, { type }));
  return api<Omit<TestimonyMedia, "url">>("testimonies/media", { method: "POST", body: fd, auth: true });
}

/** Corps de POST /teachings/:id/impact ou /series/:id/testimonies. */
export interface TestimonyPayload {
  reasons: string[];
  testimony?: string | null;
  anonymous?: boolean;
  format?: TestimonyFormat;
  mediaId?: string;
  consentMedia?: boolean;
  attendedService?: boolean;
}

export type TestimonyTarget = { kind: "teaching"; id: string } | { kind: "series"; id: string };

export const sendTestimony = (target: TestimonyTarget, body: TestimonyPayload) =>
  api<ImpactResult>(target.kind === "teaching" ? `teachings/${target.id}/impact` : `series/${target.id}/testimonies`, { method: "POST", body, auth: true });

export const eligibilityOf = (target: TestimonyTarget, signal?: AbortSignal) =>
  target.kind === "teaching" ? fetchEligibility(target.id, signal) : fetchSeriesEligibility(target.id, signal);
