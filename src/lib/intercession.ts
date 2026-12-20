/**
 * Intercesseurs : types du contrat de l'API (eclasify-back/docs/intercesseurs.md) et règles pures
 * (créneaux, validation du profil et de l'engagement), testées. Aucun texte affiché ici.
 */
import type { Attendance, CommitmentMode, CommitmentStatus, EndReason, SlotState } from "./prayer";
import type { TestimonyFormat, TestimonyMedia } from "./testimony";

export const BIO_MAX = 500;
export const NOTE_MAX = 280;
export const NAME_MIN = 2;
export const NAME_MAX = 80;
export const DAYS_MAX = 40;
export const TIMES_MAX = 3;
export const REASON_MIN = 3;
export const REASON_MAX = 500;

export type IntercessorStatus = "PENDING" | "VERIFIED" | "REJECTED" | "SUSPENDED";

export interface IntercessorProfile {
  id: string;
  displayName: string;
  bio: string;
  photoUrl: string | null;
  organization: { id: string; name: string; slug: string } | null;
  country: { iso2: string; name: string };
  timezone: string;
  status: IntercessorStatus;
  verificationNote: string | null;
  verifiedAt: string | null;
  suspendedAt: string | null;
  profileUpdatedAt: string | null;
  createdAt: string;
  stats: { activeCommitments: number; completedCommitments: number; checkIns: number; attendanceRate?: number | null; attendance?: Attendance };
}

export interface Subject {
  id: string;
  text: string;
  need: { slug: string; label: string } | null;
  anonymous: boolean;
  displayName: string;
  status: "RECEIVED" | "PRAYED";
  committedCount: number;
  maxIntercessors: number;
  full: boolean;
  createdAt: string;
}

export interface Commitment {
  id: string;
  mode: CommitmentMode;
  days: number;
  times: string[];
  note: string | null;
  startsAt: string;
  endsAt: string;
  status: CommitmentStatus;
  endedAt: string | null;
  checkInsCount: number;
  lastCheckInAt: string | null;
  checkedInToday: boolean;
  createdAt: string;
  endReason?: EndReason | null;
  todaySlots?: { time: string; state: SlotState; open?: boolean }[];
  attendance?: Attendance;
  requestRemoved?: boolean;
  /** Nul quand le fidèle a supprimé sa demande */
  request: (Subject & { answered: boolean; testimony?: { text: string; format?: TestimonyFormat; media?: TestimonyMedia | null; anonymous: boolean; displayName: string; thanksNote: string | null; createdAt: string } | null }) | null;
}

/** Ville du fuseau : « Africa/Abidjan » → « Abidjan », « America/Port_of_Spain » → « Port of Spain ». */
export function cityOf(timezone: string): string {
  return (timezone.split("/").pop() ?? timezone).replace(/_/g, " ");
}

/** « 05:00 et 21:00 » (liste localisée). */
export function listTimes(times: string[], locale: "fr" | "en"): string {
  return new Intl.ListFormat(locale, { style: "long", type: "conjunction" }).format(times);
}

// ── Candidature ────────────────────────────────────────────────────────────────────────────────

export interface ProfileForm {
  displayName: string;
  bio: string;
  photoUrl: string;
  organizationId: string;
}

export const emptyProfileForm = (p?: IntercessorProfile | null): ProfileForm => ({
  displayName: p?.displayName ?? "",
  bio: p?.bio ?? "",
  photoUrl: p?.photoUrl ?? "",
  organizationId: p?.organization?.id ?? "",
});

export type ProfileError = "nameRequired" | "nameTooLong" | "bioTooLong" | "photoInvalid";

export function validateProfile(form: ProfileForm, creating: boolean): ProfileError | null {
  if (creating) {
    const name = form.displayName.trim();
    if (name.length < NAME_MIN) return "nameRequired";
    if (name.length > NAME_MAX) return "nameTooLong";
  }
  if (form.bio.trim().length > BIO_MAX) return "bioTooLong";
  const photo = form.photoUrl.trim();
  if (photo && !/^https:\/\/\S+$/i.test(photo)) return "photoInvalid";
  return null;
}

/** POST /me/intercessor (candidature). */
export const profileCreatePayload = (f: ProfileForm) => ({
  displayName: f.displayName.trim(),
  bio: f.bio.trim(),
  ...(f.photoUrl.trim() ? { photoUrl: f.photoUrl.trim() } : {}),
  ...(f.organizationId ? { organizationId: f.organizationId } : {}),
});

/** PATCH /me/intercessor : seuls la bio et la photo se modifient. */
export const profileUpdatePayload = (f: ProfileForm) => ({ bio: f.bio.trim(), photoUrl: f.photoUrl.trim() || null });

// ── Engagement ─────────────────────────────────────────────────────────────────────────────────

export interface CommitForm {
  mode: CommitmentMode;
  days: number;
  times: string[];
  note: string;
}

export const emptyCommitForm = (c?: Commitment | null): CommitForm => ({
  mode: c?.mode ?? "ONCE",
  days: c?.mode === "DAILY" ? c.days : 7,
  times: c?.times.length ? [...c.times] : ["20:00"],
  note: c?.note ?? "",
});

export type CommitError = "timeRequired" | "timeInvalid" | "timeDuplicate" | "daysRange" | "noteTooLong";

export function validateCommit(f: CommitForm): CommitError | null {
  if (f.times.length < 1) return "timeRequired";
  if (f.times.length > TIMES_MAX || f.times.some((t) => !/^([01]\d|2[0-3]):[0-5]\d$/.test(t))) return "timeInvalid";
  if (new Set(f.times).size !== f.times.length) return "timeDuplicate";
  if (f.mode === "DAILY" && (!Number.isInteger(f.days) || f.days < 1 || f.days > DAYS_MAX)) return "daysRange";
  if (f.note.trim().length > NOTE_MAX) return "noteTooLong";
  return null;
}

/** Corps de POST …/commit (note absente si vide) ; `days` seulement en mode « Chaque jour ». */
export function commitPayload(f: CommitForm) {
  return {
    mode: f.mode,
    ...(f.mode === "DAILY" ? { days: f.days } : {}),
    times: [...f.times].sort(),
    ...(f.note.trim() ? { note: f.note.trim() } : {}),
  };
}

/** Corps de PATCH …/commitments/:id (la note vide l'efface). */
export const commitUpdatePayload = (f: CommitForm) => ({ ...commitPayload(f), note: f.note.trim() || null });

// ── Annuaire public ────────────────────────────────────────────────────────────────────────────

export interface PublicStats {
  requestsCarried: number;
  answered: number;
  attendanceRate: number | null;
}

export interface PublicIntercessor {
  id: string;
  displayName: string;
  photoUrl: string | null;
  bio: string;
  organization: { id: string; name: string; slug: string } | null;
  country: { iso2: string; name: string };
  since: string;
  stats: PublicStats;
}

export interface PublicTestimony {
  id: string;
  /** Vide pour une note vocale ou une vidéo */
  text: string;
  format?: TestimonyFormat;
  media?: TestimonyMedia | null;
  displayName: string;
  /** Ville facultative saisie par le fidèle */
  city?: string | null;
  createdAt: string;
}

export interface PublicIntercessorDetail extends PublicIntercessor {
  testimonies: { items: PublicTestimony[]; nextCursor: string | null };
}
