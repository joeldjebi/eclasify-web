"use client";
/** Signalement d'un message par un fidèle connecté (relais du BFF : `catalog/…`). */
import { api } from "./session";

export const reportTeaching = (teachingId: string, reason: string) =>
  api<{ reported: true }>(`catalog/teachings/${encodeURIComponent(teachingId)}/report`, { method: "POST", body: { reason: reason.trim() }, auth: true });
