/** Mise en forme des durées, nombres, montants et dates (français). */

/** 75 → « 1:15 » ; 3725 → « 1:02:05 ». */
export function formatClock(totalSec: number | null | undefined): string {
  const s = Math.max(0, Math.floor(Number.isFinite(totalSec) ? (totalSec as number) : 0));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  const pad = (n: number) => String(n).padStart(2, "0");
  return h > 0 ? `${h}:${pad(m)}:${pad(sec)}` : `${m}:${pad(sec)}`;
}

/** Durée lisible pour les cartes : « 45 min », « 1 h 05 », « 40 s ». */
export function formatDuration(totalSec: number | null | undefined): string {
  if (!totalSec || totalSec <= 0) return "";
  const s = Math.round(totalSec);
  if (s < 60) return `${s} s`;
  const h = Math.floor(s / 3600);
  const m = Math.round((s % 3600) / 60);
  if (h === 0) return `${Math.max(1, Math.round(s / 60))} min`;
  if (m === 60) return `${h + 1} h`;
  return m === 0 ? `${h} h` : `${h} h ${String(m).padStart(2, "0")}`;
}

/** Compteur compact : 950 → « 950 », 1 250 → « 1,3 k », 2 500 000 → « 2,5 M ». */
export function formatCount(n: number | null | undefined): string {
  const v = Math.max(0, Math.floor(Number.isFinite(n) ? (n as number) : 0));
  if (v < 1000) return String(v);
  const fmt = (x: number) => (x >= 100 ? Math.round(x).toString() : x.toFixed(1).replace(/\.0$/, "").replace(".", ","));
  const k = fmt(v / 1000);
  // 999 999 → « 1 M » (et non « 1000 k »)
  if (v < 1_000_000 && k !== "1000") return `${k} k`;
  return `${fmt(v / 1_000_000)} M`;
}

/**
 * Nom accessible d'une pastille d'action (icône seule) : « Partager, 12 partages » ;
 * l'action seule quand le compteur est nul.
 */
export function actionLabel(action: string, n: number | null | undefined, one: string, many: string): string {
  const v = Math.max(0, Math.floor(Number.isFinite(n) ? (n as number) : 0));
  return v > 0 ? `${action}, ${plural(v, one, many)}` : action;
}

/** « 1 abonné », « 12 abonnés ». */
export function plural(n: number, one: string, many: string): string {
  return `${formatCount(n)} ${n > 1 ? many : one}`;
}

/** Écoutes au format compact (comme les vues YouTube) : « 1 écoute », « 1,2 k écoutes » ; vide à 0. */
export function formatListens(n: number | null | undefined): string {
  const v = Math.max(0, Math.floor(n ?? 0));
  return v > 0 ? plural(v, "écoute", "écoutes") : "";
}

/** Montant en FCFA avec espaces insécables : 2000 → « 2 000 FCFA ». */
export function formatAmount(amount: number, symbol = "FCFA"): string {
  const digits = Math.round(amount)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, " ");
  return `${digits} ${symbol}`;
}

const MONTHS = ["janv.", "févr.", "mars", "avr.", "mai", "juin", "juil.", "août", "sept.", "oct.", "nov.", "déc."];

/** Date relative courte : « à l'instant », « il y a 5 min », « hier », « 3 déc. ». */
export function formatRelative(iso: string | null | undefined, now: Date = new Date()): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const diff = Math.max(0, (now.getTime() - d.getTime()) / 1000);
  if (diff < 60) return "à l'instant";
  if (diff < 3600) return `il y a ${Math.floor(diff / 60)} min`;
  if (diff < 86_400) return `il y a ${Math.floor(diff / 3600)} h`;
  const days = Math.floor(diff / 86_400);
  if (days === 1) return "hier";
  if (days < 7) return `il y a ${days} jours`;
  const sameYear = d.getFullYear() === now.getFullYear();
  return `${d.getDate()} ${MONTHS[d.getMonth()]}${sameYear ? "" : ` ${d.getFullYear()}`}`;
}

/** Initiales pour les pastilles : « Grâce Bamba » → « GB ». */
export function initials(name: string | null | undefined): string {
  const parts = (name ?? "").trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "E";
  return parts
    .slice(0, 2)
    .map((p) => p.charAt(0).toUpperCase())
    .join("");
}

/** « Bonjour » avant 18 h, « Bonsoir » ensuite (comme l'app). */
export function greeting(now: Date = new Date()): string {
  return now.getHours() < 18 ? "Bonjour" : "Bonsoir";
}

/** Nom affiché d'un fidèle : « Prénom Nom », ou null. */
export function fullName(u: { firstName?: string | null; lastName?: string | null } | null | undefined): string | null {
  if (!u) return null;
  const n = [u.firstName, u.lastName].filter(Boolean).join(" ").trim();
  return n || null;
}

/** Texte court pour les métadonnées (description Open Graph). */
export function truncate(text: string | null | undefined, max = 160): string {
  const t = (text ?? "").replace(/\s+/g, " ").trim();
  if (t.length <= max) return t;
  return `${t.slice(0, max - 1).replace(/\s+\S*$/, "")}…`;
}

/** Libellé du type de série. */
export function seriesLabel(type: string | null | undefined): string {
  return type === "PODCAST" ? "Podcast" : "Série";
}
