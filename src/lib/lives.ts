/**
 * Lives relayés par les églises (YouTube, Facebook, TikTok) : types de l'API et logique pure
 * (fusion des événements temps réel, tri, libellés, églises à prévenir). Testé, sans dépendance.
 */

export type LivePlatform = "YOUTUBE" | "FACEBOOK" | "TIKTOK";
export type LiveStatus = "SCHEDULED" | "LIVE" | "ENDED";

export interface LiveOrg {
  id: string;
  name: string;
  sigle: string | null;
  acronym: string | null;
  slug: string;
  logoUrl: string | null;
}

export interface LivePublic {
  id: string;
  platform: LivePlatform;
  url: string;
  embedUrl: string | null;
  title: string;
  description: string | null;
  status: LiveStatus;
  scheduledAt: string | null;
  startedAt: string | null;
  endedAt: string | null;
  createdAt: string | null;
  org: LiveOrg;
  branch: { id: string; name: string } | null;
}

export interface LiveEnded {
  id: string;
  organizationId: string;
}

/** Événements Socket.IO (namespace `/realtime`) diffusés à tous ; le client filtre. */
export type LiveEvent =
  | { type: "live.scheduled"; live: LivePublic }
  | { type: "live.started"; live: LivePublic }
  | { type: "live.updated"; live: LivePublic }
  | { type: "live.ended"; ended: LiveEnded };

export const LIVE_EVENT_NAMES = ["live.scheduled", "live.started", "live.updated", "live.ended"] as const;
export type LiveEventName = (typeof LIVE_EVENT_NAMES)[number];

/** Fenêtre de la rangée « En direct » pour les lives programmés (comme l'API : 7 jours). */
export const SCHEDULED_WINDOW_MS = 7 * 86_400_000;

const PLATFORMS: Record<LivePlatform, string> = { YOUTUBE: "YouTube", FACEBOOK: "Facebook", TIKTOK: "TikTok" };

export function platformLabel(p: LivePlatform | string): string {
  return PLATFORMS[p as LivePlatform] ?? "le direct";
}

/** Vérifie la forme minimale d'un live reçu (données du réseau : jamais supposées valides). */
export function isLivePublic(x: unknown): x is LivePublic {
  if (!x || typeof x !== "object") return false;
  const l = x as Partial<LivePublic>;
  return (
    typeof l.id === "string" &&
    typeof l.title === "string" &&
    typeof l.url === "string" &&
    (l.status === "SCHEDULED" || l.status === "LIVE" || l.status === "ENDED") &&
    (l.platform === "YOUTUBE" || l.platform === "FACEBOOK" || l.platform === "TIKTOK") &&
    !!l.org &&
    typeof l.org.id === "string" &&
    typeof l.org.slug === "string"
  );
}

/** Transforme un message Socket.IO brut en événement typé (null si inattendu). */
export function toLiveEvent(name: string, payload: unknown): LiveEvent | null {
  if (name === "live.ended") {
    const p = payload as Partial<LiveEnded> | null;
    if (!p || typeof p.id !== "string") return null;
    return { type: "live.ended", ended: { id: p.id, organizationId: typeof p.organizationId === "string" ? p.organizationId : "" } };
  }
  if (name !== "live.scheduled" && name !== "live.started" && name !== "live.updated") return null;
  return isLivePublic(payload) ? { type: name, live: payload } : null;
}

const time = (iso: string | null | undefined) => {
  const t = iso ? new Date(iso).getTime() : NaN;
  return Number.isNaN(t) ? Number.POSITIVE_INFINITY : t;
};

/** Ordre d'affichage : en direct d'abord (le plus récent en premier), puis programmés par date. */
export function sortLives(items: LivePublic[]): LivePublic[] {
  return [...items].sort((a, b) => {
    if (a.status !== b.status) {
      if (a.status === "LIVE") return -1;
      if (b.status === "LIVE") return 1;
    }
    if (a.status === "LIVE" && b.status === "LIVE") return time(b.startedAt) - time(a.startedAt) || a.id.localeCompare(b.id);
    return time(a.scheduledAt) - time(b.scheduledAt) || a.id.localeCompare(b.id);
  });
}

/** Lives à montrer : en cours, ou programmés dans la fenêtre (sans les terminés). */
export function visibleLives(items: LivePublic[], now: Date = new Date(), windowMs = SCHEDULED_WINDOW_MS): LivePublic[] {
  const limit = now.getTime() + windowMs;
  return sortLives(
    items.filter((l) => {
      if (l.status === "LIVE") return true;
      if (l.status !== "SCHEDULED") return false;
      const at = time(l.scheduledAt);
      return at === Number.POSITIVE_INFINITY || at <= limit;
    }),
  );
}

/**
 * Applique un événement temps réel à une liste : ajout, mise à jour, retrait.
 * `orgId` restreint la liste à une église (page église). Renvoie la même référence si rien ne change.
 */
export function applyLiveEvent(items: LivePublic[], ev: LiveEvent, orgId?: string): LivePublic[] {
  if (ev.type === "live.ended") {
    return items.some((l) => l.id === ev.ended.id) ? items.filter((l) => l.id !== ev.ended.id) : items;
  }
  const live = ev.live;
  if (orgId && live.org.id !== orgId) return items;
  if (live.status === "ENDED") {
    return items.some((l) => l.id === live.id) ? items.filter((l) => l.id !== live.id) : items;
  }
  const idx = items.findIndex((l) => l.id === live.id);
  const next = idx >= 0 ? items.map((l, i) => (i === idx ? { ...l, ...live } : l)) : [...items, live];
  return sortLives(next);
}

/** Applique un événement à un live affiché seul (page /live/[id]). */
export function applyEventToLive(live: LivePublic, ev: LiveEvent): LivePublic {
  if (ev.type === "live.ended") {
    return ev.ended.id === live.id ? { ...live, status: "ENDED", endedAt: live.endedAt ?? new Date().toISOString() } : live;
  }
  return ev.live.id === live.id ? { ...live, ...ev.live } : live;
}

/** Identifiant du live en cours d'une église, s'il y en a un. */
export function currentLiveOf(items: LivePublic[], orgId: string): LivePublic | null {
  return sortLives(items.filter((l) => l.org.id === orgId && l.status === "LIVE"))[0] ?? null;
}

const DAYS = ["dim.", "lun.", "mar.", "mer.", "jeu.", "ven.", "sam."];
const MONTHS = ["janv.", "févr.", "mars", "avr.", "mai", "juin", "juil.", "août", "sept.", "oct.", "nov.", "déc."];

const sameDay = (a: Date, b: Date) => a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();

/**
 * Date et heure d'un live programmé, heure locale du navigateur :
 * « aujourd'hui 18 h 30 », « demain 9 h », « sam. 21 déc. 10 h », « 3 janv. 2027 10 h ».
 */
export function formatLiveDate(iso: string | null | undefined, now: Date = new Date()): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const hour = `${d.getHours()} h${d.getMinutes() ? ` ${String(d.getMinutes()).padStart(2, "0")}` : ""}`;
  if (sameDay(d, now)) return `aujourd'hui ${hour}`;
  const tomorrow = new Date(now);
  tomorrow.setDate(now.getDate() + 1);
  if (sameDay(d, tomorrow)) return `demain ${hour}`;
  const year = d.getFullYear() === now.getFullYear() ? "" : ` ${d.getFullYear()}`;
  const day = year ? "" : `${DAYS[d.getDay()]} `;
  return `${day}${d.getDate()} ${MONTHS[d.getMonth()]}${year} ${hour}`;
}

/** Libellé de statut d'une carte : « En direct », « Programmé · demain 9 h », « Terminé ». */
export function liveStatusLabel(live: Pick<LivePublic, "status" | "scheduledAt">, now: Date = new Date()): string {
  if (live.status === "LIVE") return "En direct";
  if (live.status === "ENDED") return "Terminé";
  const when = formatLiveDate(live.scheduledAt, now);
  return when ? `Programmé · ${when}` : "Programmé";
}

/** Nom court de l'église (sigle, acronyme, sinon nom). */
export function orgShortName(org: Pick<LiveOrg, "name" | "sigle" | "acronym">): string {
  return org.sigle || org.acronym || org.name;
}

/** Églises dont le fidèle veut être prévenu : abonnements du compte + choix locaux (« Me prévenir »). */
export function alertOrgIds(followedOrgIds: Iterable<string>, localOrgIds: Iterable<string>): Set<string> {
  return new Set([...followedOrgIds, ...localOrgIds]);
}

/** Faut-il afficher une notification pour ce live qui commence ? */
export function shouldNotify(
  live: LivePublic,
  orgIds: Set<string>,
  opts: { permission: string; alreadyNotified?: Set<string> },
): boolean {
  if (opts.permission !== "granted") return false;
  if (live.status !== "LIVE") return false;
  if (opts.alreadyNotified?.has(live.id)) return false;
  return orgIds.has(live.org.id);
}

/** Contenu de la notification navigateur. */
export function notificationContent(live: LivePublic): { title: string; body: string; tag: string; url: string } {
  return {
    title: `${live.org.name} est en direct`,
    body: live.title,
    tag: `live-${live.id}`,
    url: `/live/${encodeURIComponent(live.id)}`,
  };
}

/** Bascule d'une église dans la liste locale « Me prévenir ». */
export function toggleId(list: string[], id: string, on: boolean): string[] {
  const rest = list.filter((x) => x !== id);
  return on ? [...rest, id] : rest;
}

/** Origine (schéma + hôte) de l'API, pour Socket.IO : « https://api.3virgules.online/api/v1 » → « https://api.3virgules.online ». */
export function realtimeOrigin(apiUrl: string): string | null {
  try {
    return new URL(apiUrl).origin;
  } catch {
    return null;
  }
}

/** Hôtes autorisés dans le lecteur intégré (mêmes que la politique `frame-src` du site). */
const EMBED_PREFIXES = ["https://www.youtube.com/embed/", "https://www.youtube-nocookie.com/embed/", "https://www.facebook.com/plugins/video.php"];

/** Adresse du lecteur intégré si elle est sûre (YouTube / Facebook), sinon null (lien externe). */
export function safeEmbedUrl(live: Pick<LivePublic, "platform" | "embedUrl">): string | null {
  if (live.platform === "TIKTOK" || !live.embedUrl) return null;
  return EMBED_PREFIXES.some((p) => live.embedUrl!.startsWith(p)) ? live.embedUrl : null;
}

/** Lien externe affichable (https uniquement), sinon null. */
export function safeExternalUrl(url: string | null | undefined): string | null {
  if (!url) return null;
  try {
    const u = new URL(url);
    return u.protocol === "https:" ? u.toString() : null;
  } catch {
    return null;
  }
}

/** Lien du profil TikTok à partir du nom d'utilisateur (« @eglise » ou « eglise »). */
export function tiktokProfileUrl(username: string | null | undefined): string | null {
  const u = (username ?? "").trim().replace(/^@+/, "");
  if (!/^[\w.]{1,64}$/.test(u)) return null;
  return `https://www.tiktok.com/@${u}`;
}

/** Identifiant de live acceptable dans une adresse (évite un appel inutile à l'API). */
export function isLiveId(id: string): boolean {
  return /^[\w-]{1,64}$/.test(id);
}
