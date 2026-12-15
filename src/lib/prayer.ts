/**
 * Demandes de prière et mur de prière : types du contrat de l'API (eclasify-back/docs/prayer-api.md)
 * et règles pures du formulaire (testées). Aucun texte affiché ici : les libellés viennent des
 * messages (espace « Prayer »).
 */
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

export interface PrayerCreated {
  id: string;
  status: PrayerStatus;
  createdAt: string;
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
  organization: PrayerChurch;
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
  organization: PrayerChurch;
  prayCount: number;
  prayedByMe: boolean;
  mine: boolean;
  createdAt: string;
}

export interface Paged<T> {
  items: T[];
  nextCursor: string | null;
}

export interface PrayerForm {
  organizationId: string;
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
  organizationId,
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

export type PrayerFormError = "churchRequired" | "textRequired" | "textTooLong" | "channelRequired" | "wallRequired" | "wallTooLong";

/** Première erreur du formulaire (clé de `Prayer.form.errors`), ou null. */
export function validatePrayer(form: PrayerForm): PrayerFormError | null {
  if (!form.organizationId) return "churchRequired";
  const text = form.text.trim();
  if (text.length < 3) return "textRequired";
  if (text.length > PRAYER_TEXT_MAX) return "textTooLong";
  if (form.contactMe && !form.anonymous && !form.contactChannel) return "channelRequired";
  if (form.shareOnWall) {
    const wall = form.wallText.trim();
    if (!wall) return "wallRequired";
    if (wall.length > WALL_TEXT_MAX) return "wallTooLong";
  }
  return null;
}

/** Corps de POST /me/prayer-requests (jamais de contactMe en anonyme). */
export function prayerPayload(form: PrayerForm) {
  const contactMe = form.contactMe && !form.anonymous;
  return {
    organizationId: form.organizationId,
    needSlug: form.needSlug === "other" ? null : form.needSlug,
    text: form.text.trim(),
    visibility: form.visibility,
    anonymous: form.anonymous,
    contactMe,
    ...(contactMe && form.contactChannel ? { contactChannel: form.contactChannel } : {}),
    shareOnWall: form.shareOnWall,
    ...(form.shareOnWall ? { wallText: form.wallText.trim(), wallAnonymous: form.wallAnonymous } : {}),
  };
}

/** Lien d'appel : seulement des chiffres et un « + » initial. */
export const telHref = (phone: string) => `tel:${phone.replace(/[^\d+]/g, "")}`;
