/**
 * Serviteurs de Dieu (profils solo, sans église) : types du contrat de l'API
 * (docs/16-serviteurs.md), icônes des types et règles pures (validation, corps des requêtes), testées.
 * Aucun texte affiché ici.
 */
import type { IconName } from "@/components/Icon";
import { safeExternalUrl } from "./lives";
import type { ContentLanguage, SeriesType, Teaching, TeachingServant } from "./types";

export const SERVANT_BIO_MAX = 1000;
export const SERVANT_NAME_MIN = 2;
export const SERVANT_NAME_MAX = 80;
export const SERVANT_CITY_MAX = 80;
export const SERVANT_REASON_MIN = 3;
export const SERVANT_REASON_MAX = 500;

export const SERVANT_LINK_KEYS = ["facebook", "youtube", "instagram", "tiktok", "website"] as const;
export type ServantLinkKey = (typeof SERVANT_LINK_KEYS)[number];
export type ServantLinks = Partial<Record<ServantLinkKey, string>>;

export type ServantStatus = "PENDING" | "VERIFIED" | "REJECTED" | "SUSPENDED";

export interface ServantType {
  id: string;
  slug: string;
  name: string;
  namePlural: string;
  iconKey: string;
  count?: number;
}

export interface ServantCard {
  id: string;
  slug: string;
  displayName: string;
  photoUrl: string | null;
  city: string | null;
  country: { iso2: string; name: string };
  type: Pick<ServantType, "id" | "slug" | "name" | "namePlural" | "iconKey">;
  verified: boolean;
  verifiedAt: string | null;
  followers: number;
}

export interface ServantPage {
  items: ServantCard[];
  total: number;
  page: number;
  limit: number;
}

/** Série ou podcast d'un serviteur (page publique). */
export interface ServantSeries {
  id: string;
  title: string;
  description: string | null;
  type: SeriesType;
  language?: ContentLanguage | null;
  episodeCount: number;
  coverUrl: string | null;
  coverWideUrl: string | null;
  coverSource?: string;
}

export interface ServantDetail extends ServantCard {
  bio: string;
  links: ServantLinks;
  following: boolean;
  isMine: boolean;
  /** Absents d'une API plus ancienne */
  series?: ServantSeries[];
  podcasts?: ServantSeries[];
  stats?: { followers: number; teachings: number };
}

export interface MyServant {
  id: string;
  slug: string;
  type: Pick<ServantType, "id" | "slug" | "name" | "namePlural" | "iconKey">;
  displayName: string;
  bio: string;
  photoUrl: string | null;
  city: string | null;
  links: ServantLinks;
  country: { iso2: string; name: string };
  status: ServantStatus;
  verificationNote: string | null;
  suspensionReason: "ADMIN" | "CHURCH_ROLE" | null;
  church: { id: string; name: string } | null;
  canRequestReactivation: boolean;
  reactivationRequestedAt: string | null;
  verifiedAt: string | null;
  suspendedAt: string | null;
  profileUpdatedAt: string | null;
  createdAt: string;
  identity: { status: "PENDING" | "VERIFIED" | "REJECTED" | null; source: "SERVANT" | "INTERCESSOR" | null; note: string | null };
  stats: { followers: number };
}

export interface ServantEligibility {
  hasProfile: boolean;
  status: ServantStatus | null;
  church: { id: string; name: string } | null;
  canApply: boolean;
}

// ── Icônes des types (icon_key de l'API) vers les icônes du site, repli générique ─────────────────

export const SERVANT_ICONS: Record<string, IconName> = {
  book: "library",
  flame: "flame",
  cross: "church",
  dove: "sparkles",
  hands: "handHeart",
  mic: "mic",
  music: "headphones",
  star: "sparkles",
};

export function servantIcon(key: string | null | undefined): IconName {
  return SERVANT_ICONS[(key ?? "").trim().toLowerCase()] ?? "user";
}

// ── Annuaire ───────────────────────────────────────────────────────────────────────────────────

/** Filtre de type valide (slug) tiré de l'adresse, sinon vide. */
export const parseTypeSlug = (v: string | undefined): string => (v && /^[a-z0-9-]{1,40}$/.test(v) ? v : "");

/** Adresse de l'annuaire pour un filtre (« Tous » : sans paramètre). */
export function directoryHref(params: { type?: string; q?: string }): string {
  const sp = new URLSearchParams();
  if (params.type) sp.set("type", params.type);
  if (params.q) sp.set("q", params.q);
  const s = sp.toString();
  return s ? `/serviteurs?${s}` : "/serviteurs";
}

// ── Demande ────────────────────────────────────────────────────────────────────────────────────

export interface ServantForm {
  typeId: string;
  displayName: string;
  bio: string;
  city: string;
  links: Record<ServantLinkKey, string>;
  noChurch: boolean;
}

export const emptyLinks = (): Record<ServantLinkKey, string> => ({ facebook: "", youtube: "", instagram: "", tiktok: "", website: "" });

export const emptyServantForm = (p?: MyServant | null): ServantForm => ({
  typeId: p?.type.id ?? "",
  displayName: p?.displayName ?? "",
  bio: p?.bio ?? "",
  city: p?.city ?? "",
  links: { ...emptyLinks(), ...(p?.links ?? {}) },
  noChurch: false,
});

export type ServantError = "typeRequired" | "nameRequired" | "nameTooLong" | "bioTooLong" | "cityTooLong" | "linkInvalid" | "declarationRequired";

export function validateServant(f: ServantForm, creating: boolean): ServantError | null {
  if (!f.typeId) return "typeRequired";
  const name = f.displayName.trim();
  if (name.length < SERVANT_NAME_MIN) return "nameRequired";
  if (name.length > SERVANT_NAME_MAX) return "nameTooLong";
  if (f.bio.trim().length > SERVANT_BIO_MAX) return "bioTooLong";
  if (f.city.trim().length > SERVANT_CITY_MAX) return "cityTooLong";
  for (const k of SERVANT_LINK_KEYS) {
    const v = f.links[k].trim();
    if (v && !safeExternalUrl(v)) return "linkInvalid";
  }
  if (creating && !f.noChurch) return "declarationRequired";
  return null;
}

const cleanLinks = (links: Record<ServantLinkKey, string>): ServantLinks =>
  Object.fromEntries(SERVANT_LINK_KEYS.flatMap((k) => (links[k].trim() ? [[k, links[k].trim()]] : []))) as ServantLinks;

/** POST /me/servant (demande). */
export const servantCreatePayload = (f: ServantForm) => ({
  typeId: f.typeId,
  displayName: f.displayName.trim(),
  bio: f.bio.trim(),
  ...(f.city.trim() ? { city: f.city.trim() } : {}),
  links: cleanLinks(f.links),
  noChurch: true as const,
});

/** PATCH /me/servant : bio, ville, réseaux (la photo vient du compte) ; nom et type seulement s'ils changent (ils repassent en vérification). */
export function servantUpdatePayload(f: ServantForm, current: MyServant) {
  const name = f.displayName.trim();
  return {
    bio: f.bio.trim(),
    city: f.city.trim() || null,
    links: cleanLinks(f.links),
    ...(name !== current.displayName ? { displayName: name } : {}),
    ...(f.typeId !== current.type.id ? { typeId: f.typeId } : {}),
  };
}

/** Le nom ou le type change : le profil repasse en vérification et sa page est masquée. */
export const needsReview = (f: ServantForm, current: MyServant): boolean => f.displayName.trim() !== current.displayName || f.typeId !== current.type.id;

/** Identité à envoyer (ou à renvoyer si refusée). */
export const identityNeeded = (p: MyServant): boolean => p.identity.status === null || p.identity.status === "REJECTED";

// ── Qui publie un message (église ou serviteur de Dieu) ───────────────────────────────────────

export interface TeachingOwner {
  /** Nom à afficher (serviteur, sinon pasteur, sinon église) */
  name: string;
  avatarUrl: string | null;
  /** Page à ouvrir : serviteur (/serviteurs/<slug>), pasteur (/p/<id>) ou église (/e/<slug>) ; jamais une page église pour un serviteur */
  href: string;
  /** Deuxième ligne (type du serviteur, ou église du pasteur) ; null pour une église sans pasteur */
  meta: string | null;
  /** Comme `meta`, mais l'église est donnée même sans pasteur */
  metaAlways: string;
  servant: TeachingServant | null;
}

export function teachingOwner(t: Pick<Teaching, "servant" | "preacher" | "branch">): TeachingOwner {
  const org = t.branch.organization;
  const church = org.acronym ?? org.name;
  if (t.servant) {
    return {
      name: t.servant.displayName,
      avatarUrl: t.servant.photoUrl,
      href: `/serviteurs/${t.servant.slug}`,
      meta: t.servant.type.name,
      metaAlways: t.servant.type.name,
      servant: t.servant,
    };
  }
  return {
    name: t.preacher?.name ?? org.name,
    avatarUrl: t.preacher?.avatarUrl ?? org.logoUrl,
    href: t.preacher ? `/p/${t.preacher.id}` : `/e/${org.slug}`,
    meta: t.preacher ? church : null,
    metaAlways: church,
    servant: null,
  };
}

/** Motif d'un signalement de message : 3 à 500 caractères (espaces retirés). */
export function validReportReason(reason: string): boolean {
  const n = reason.trim().length;
  return n >= SERVANT_REASON_MIN && n <= SERVANT_REASON_MAX;
}
