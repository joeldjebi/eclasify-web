/**
 * Demandes de prière et mur de prière : types du contrat de l'API (eclasify-back/docs/prayer-api.md)
 * et règles pures du formulaire (testées). Aucun texte affiché ici : les libellés viennent des
 * messages (espace « Prayer »).
 */

import type { TestimonyFormat, TestimonyMedia } from "./testimony";

export const PRAYER_TEXT_MAX = 500;
export const WALL_TEXT_MAX = 280;

export type PrayerVisibility = "PASTOR_ONLY" | "PRAYER_TEAM";
export type PrayerChannel = "CALL" | "WHATSAPP";
export type PrayerStatus = "RECEIVED" | "PRAYED" | "ANSWERED" | "CLOSED";
export type WallStatus = "PENDING" | "APPROVED" | "REJECTED";

export interface HelpLine {
  label: string;
  phone: string;
}

export type PrayerRecipient = "CHURCH" | "INTERCESSORS" | "BOTH";
export type CommitmentMode = "ONCE" | "DAILY";
export type CommitmentStatus = "ACTIVE" | "COMPLETED" | "WITHDRAWN";

/** Intercesseur qui prie pour une demande du fidèle (champ `intercessors` de GET /me/prayer-requests). */
export interface PrayerIntercessor {
  id: string;
  displayName: string;
  photoUrl: string | null;
  organizationName: string | null;
  timezone: string;
  mode: CommitmentMode;
  days: number;
  times: string[];
  note: string | null;
  status: CommitmentStatus;
  inactive: boolean;
  endReason?: EndReason | null;
  attendance?: Attendance;
  /** Prochain créneau (ISO UTC), nul si plus aucun */
  nextSlotAt?: string | null;
  /** Offrande possible : demande exaucée avec témoignage, intercesseur validé */
  canOffer?: boolean;
  /** Total des offrandes réussies de cette demande à cet intercesseur */
  offeredTotal?: number;
  checkIns: number;
  lastCheckInAt: string | null;
  createdAt: string;
}

export type EndReason = "ANSWERED" | "CLOSED" | "REQUEST_DELETED" | "EXPIRED" | "WITHDRAWN" | "SUSPENDED";
export type SlotState = "PRAYED" | "MISSED" | "UPCOMING";

/** Assiduité d'un engagement : `days` seulement dans le détail (GET /me/prayer-requests/:id). */
export interface Attendance {
  plannedSlots: number;
  dueSlots: number;
  prayedSlots: number;
  missedSlots: number;
  rate: number | null;
  days?: { date: string; slots: { time: string; state: SlotState; checkedAt?: string }[] }[];
}

export type TestimonyStatus = "PENDING" | "APPROVED" | "REJECTED";

/** Témoignage d'exaucement du fidèle (`status` nul : gardé privé, sans consentement de publication). */
export interface PrayerTestimony {
  id: string;
  /** Vide pour une note vocale ou une vidéo */
  text: string;
  format?: TestimonyFormat;
  media?: TestimonyMedia | null;
  anonymous: boolean;
  thanksNote: string | null;
  /** Ville facultative, affichée sous le témoignage publié */
  city?: string | null;
  publicConsent: boolean;
  status: TestimonyStatus | null;
  rejectionReason: string | null;
  hidden: boolean;
  createdAt: string;
  updatedAt: string;
}

export const TESTIMONY_MIN = 10;
export const TESTIMONY_MAX = 1000;
export const THANKS_MAX = 280;
export const CITY_MAX = 60;

export interface TestimonyForm {
  text: string;
  anonymous: boolean;
  thanksNote: string;
  /** Ville facultative (≤ 60), affichée sous le témoignage publié */
  city: string;
  publicConsent: boolean;
  /** Écrit, note vocale ou vidéo (voix / vidéo : jamais anonyme, texte facultatif) */
  format: TestimonyFormat;
  /** Fichier déjà envoyé par /testimonies/media ; absent : le fichier joint est gardé */
  mediaId?: string;
  consentMedia?: boolean;
}

export const emptyTestimonyForm = (t?: PrayerTestimony | null): TestimonyForm => ({
  text: t?.format && t.format !== "TEXT" ? "" : (t?.text ?? ""),
  anonymous: t?.anonymous ?? false,
  thanksNote: t?.thanksNote ?? "",
  city: t?.city ?? "",
  publicConsent: t?.publicConsent ?? true, // coché par défaut, décochable
  format: t?.format ?? "TEXT",
});

export type TestimonyError = "textShort" | "textLong" | "thanksLong";

/** `optional` : un texte vide est permis (« Marquer comme exaucée » sans témoignage). */
export function validateTestimony(f: TestimonyForm, optional: boolean): TestimonyError | null {
  // Voix ou vidéo : l'enregistrement et le consentement sont vérifiés par la fenêtre
  if (f.format !== "TEXT") return f.thanksNote.trim().length > THANKS_MAX ? "thanksLong" : null;
  const len = f.text.trim().length;
  if (optional && len === 0) return null;
  if (len < TESTIMONY_MIN) return "textShort";
  if (len > TESTIMONY_MAX) return "textLong";
  if (f.thanksNote.trim().length > THANKS_MAX) return "thanksLong";
  return null;
}

export const testimonyPayload = (f: TestimonyForm) => {
  const media = f.format !== "TEXT";
  return {
    ...(media ? {} : { text: f.text.trim() }),
    anonymous: media ? false : f.anonymous,
    ...(f.thanksNote.trim() ? { thanksNote: f.thanksNote.trim() } : {}),
    // Vide : null, qui efface aussi une ville déjà enregistrée
    city: f.city.trim().slice(0, CITY_MAX) || null,
    publicConsent: f.publicConsent,
    format: f.format,
    ...(media && f.mediaId ? { mediaId: f.mediaId, consentMedia: f.consentMedia === true } : {}),
  };
};

export interface PrayerCreated {
  id: string;
  status: PrayerStatus;
  createdAt: string;
  toIntercessors?: boolean;
  wallPost: { id: string; status: WallStatus } | null;
  distress: boolean;
  helpLines: HelpLine[];
}

export interface PrayerChurch {
  id: string;
  name: string;
  slug: string;
}

export interface MyPrayer {
  id: string;
  organization: PrayerChurch | null;
  toIntercessors: boolean;
  /** Notification à chaque prière des intercesseurs (défaut : oui) */
  notifyOnPrayer?: boolean;
  testimony?: PrayerTestimony | null;
  committedCount?: number;
  maxIntercessors?: number;
  activeCommitments?: number;
  deletePenaltyDays?: number;
  intercessors: PrayerIntercessor[];
  need: { slug: string; label: string } | null;
  text: string;
  visibility: PrayerVisibility;
  anonymous: boolean;
  contactMe: boolean;
  contactChannel: PrayerChannel | null;
  status: PrayerStatus;
  prayedCount: number;
  lastPrayedAt: string | null;
  answeredAt: string | null;
  closedAt: string | null;
  createdAt: string;
  wallPost: { id: string; text: string; anonymous: boolean; status: WallStatus; rejectionReason: string | null; hidden: boolean; prayCount: number } | null;
}

export interface WallPost {
  id: string;
  text: string;
  displayName: string;
  /** Nul : demande confiée aux intercesseurs seuls (publication validée par Eclesify) */
  organization: PrayerChurch | null;
  toIntercessors?: boolean;
  intercessorsCount?: number | null;
  prayCount: number;
  prayedByMe: boolean;
  mine: boolean;
  createdAt: string;
}

export interface Paged<T> {
  items: T[];
  nextCursor: string | null;
  /** Fin de la sanction après suppression d'une demande portée par des intercesseurs */
  blockedUntil?: string | null;
}

export interface PrayerForm {
  recipient: PrayerRecipient;
  /** Vide = aucune église (seulement avec « Les intercesseurs ») */
  organizationId: string;
  intercessorConsent: boolean;
  /** Slug d'un besoin, ou "other" */
  needSlug: string;
  text: string;
  visibility: PrayerVisibility;
  anonymous: boolean;
  contactMe: boolean;
  contactChannel: PrayerChannel | "";
  shareOnWall: boolean;
  wallText: string;
  /** Vrai dès que le fidèle a modifié lui-même la version publique */
  wallEdited: boolean;
  wallAnonymous: boolean;
}

export const emptyPrayerForm = (organizationId = ""): PrayerForm => ({
  recipient: "CHURCH",
  organizationId,
  intercessorConsent: false,
  needSlug: "other",
  text: "",
  visibility: "PASTOR_ONLY",
  anonymous: false,
  contactMe: false,
  contactChannel: "",
  shareOnWall: false,
  wallText: "",
  wallEdited: false,
  wallAnonymous: false,
});

/** Version publique proposée : le texte, coupé à 280 caractères sur une limite de mot. */
export function wallPrefill(text: string): string {
  const clean = text.trim();
  if (clean.length <= WALL_TEXT_MAX) return clean;
  const cut = clean.slice(0, WALL_TEXT_MAX - 1);
  const space = cut.lastIndexOf(" ");
  return `${(space > WALL_TEXT_MAX * 0.6 ? cut.slice(0, space) : cut).trimEnd()}…`;
}

/** Nouveau texte privé : la version publique le suit tant que le fidèle ne l'a pas modifiée. */
export function withText(form: PrayerForm, text: string): PrayerForm {
  return { ...form, text, wallText: form.wallEdited ? form.wallText : wallPrefill(text) };
}

/** « Rester anonyme » exclut « Recontactez-moi » et propose « Anonyme » sur le mur. */
export function withAnonymous(form: PrayerForm, anonymous: boolean): PrayerForm {
  return {
    ...form,
    anonymous,
    contactMe: anonymous ? false : form.contactMe,
    contactChannel: anonymous ? "" : form.contactChannel,
    wallAnonymous: anonymous ? true : form.wallAnonymous,
  };
}

export function withContact(form: PrayerForm, contactMe: boolean): PrayerForm {
  if (form.anonymous) return form;
  return { ...form, contactMe, contactChannel: contactMe ? form.contactChannel || "CALL" : "" };
}

export function withWall(form: PrayerForm, shareOnWall: boolean): PrayerForm {
  return {
    ...form,
    shareOnWall,
    wallText: shareOnWall && !form.wallEdited ? wallPrefill(form.text) : form.wallText,
  };
}

/** Le mur et « Recontactez-moi » passent par l'église : l'API les refuse sans église. */
export const hasChurch = (form: Pick<PrayerForm, "organizationId" | "recipient">) => Boolean(form.organizationId);

/** Partage sur le mur : avec une église, ou avec « Les intercesseurs » seuls (validé alors par l'équipe Eclesify). */
export const wallAllowed = (form: Pick<PrayerForm, "organizationId" | "recipient">) => hasChurch(form) || form.recipient === "INTERCESSORS";

export type PrayerFormError = "consentRequired" | "churchRequired" | "textRequired" | "textTooLong" | "channelRequired" | "wallRequired" | "wallTooLong";

/** Première erreur du formulaire (clé de `Prayer.form.errors`), ou null. */
export function validatePrayer(form: PrayerForm): PrayerFormError | null {
  if (form.recipient !== "INTERCESSORS" && !form.organizationId) return "churchRequired";
  const text = form.text.trim();
  if (text.length < 3) return "textRequired";
  if (text.length > PRAYER_TEXT_MAX) return "textTooLong";
  if (form.recipient !== "CHURCH" && !form.intercessorConsent) return "consentRequired";
  const church = hasChurch(form);
  if (church && form.contactMe && !form.anonymous && !form.contactChannel) return "channelRequired";
  if (wallAllowed(form) && form.shareOnWall) {
    const wall = form.wallText.trim();
    if (!wall) return "wallRequired";
    if (wall.length > WALL_TEXT_MAX) return "wallTooLong";
  }
  return null;
}

/** Corps de POST /me/prayer-requests (jamais de contactMe en anonyme). */
export function prayerPayload(form: PrayerForm) {
  const church = hasChurch(form);
  const contactMe = form.contactMe && !form.anonymous && church;
  const shareOnWall = form.shareOnWall && wallAllowed(form);
  const toIntercessors = form.recipient !== "CHURCH";
  return {
    ...(church ? { organizationId: form.organizationId } : {}),
    toIntercessors,
    ...(toIntercessors ? { intercessorConsent: true } : {}),
    needSlug: form.needSlug === "other" ? null : form.needSlug,
    text: form.text.trim(),
    visibility: form.visibility,
    anonymous: form.anonymous,
    contactMe,
    ...(contactMe && form.contactChannel ? { contactChannel: form.contactChannel } : {}),
    shareOnWall,
    ...(shareOnWall ? { wallText: form.wallText.trim(), wallAnonymous: form.wallAnonymous } : {}),
  };
}

/** Lien d'appel : seulement des chiffres et un « + » initial. */
export const telHref = (phone: string) => `tel:${phone.replace(/[^\d+]/g, "")}`;

// ── Programme et historique des prières ────────────────────────────────────────────────────────

export interface PrayerLogItem {
  id: string;
  type: "COMMITTED" | "PRAYED" | "ENDED";
  at: string;
  intercessor: { id: string; displayName: string; photoUrl: string | null };
  slot: { localDate: string; time: string } | null;
  endReason: string | null;
}

export interface PrayerLogPage {
  items: PrayerLogItem[];
  nextBefore: string | null;
}

/** Vrai si le fuseau de l'intercesseur n'est pas celui du navigateur (la mention « heure d'Abidjan » devient utile). */
export function zoneDiffers(timezone: string): boolean {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone !== timezone;
  } catch {
    return true;
  }
}

const dayKey = (d: Date) => `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;

/** Prochain créneau en heure du navigateur : aujourd'hui, demain ou une date (`time` en « HH:mm » local). */
export function describeNextSlot(iso: string, now: Date = new Date()): { kind: "today" | "tomorrow" | "date"; time: string; date: Date } | null {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return null;
  const time = `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
  const tomorrow = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
  const kind = dayKey(d) === dayKey(now) ? "today" : dayKey(d) === dayKey(tomorrow) ? "tomorrow" : "date";
  return { kind, time, date: d };
}
