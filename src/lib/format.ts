/**
 * Mise en forme des durées, nombres, montants et dates selon la langue (`locale`, français par
 * défaut). Les mots (« message », « abonné »…) viennent des fichiers de messages : ici, seulement
 * des nombres, des unités et `Intl`.
 */
import type { Locale } from "@/i18n/config";

/** 75 → « 1:15 » ; 3725 → « 1:02:05 ». */
export function formatClock(totalSec: number | null | undefined): string {
  const s = Math.max(0, Math.floor(Number.isFinite(totalSec) ? (totalSec as number) : 0));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  const pad = (n: number) => String(n).padStart(2, "0");
  return h > 0 ? `${h}:${pad(m)}:${pad(sec)}` : `${m}:${pad(sec)}`;
}

/** Durée lisible pour les cartes : « 45 min », « 1 h 05 », « 40 s » (en : « 45 min », « 1 hr 5 min », « 40 sec »). */
export function formatDuration(totalSec: number | null | undefined, locale: Locale = "fr"): string {
  if (!totalSec || totalSec <= 0) return "";
  const s = Math.round(totalSec);
  const en = locale === "en";
  if (s < 60) return en ? `${s} sec` : `${s} s`;
  const h = Math.floor(s / 3600);
  const m = Math.round((s % 3600) / 60);
  if (h === 0) return `${Math.max(1, Math.round(s / 60))} min`;
  if (m === 60) return en ? `${h + 1} hr` : `${h + 1} h`;
  if (en) return m === 0 ? `${h} hr` : `${h} hr ${m} min`;
  return m === 0 ? `${h} h` : `${h} h ${String(m).padStart(2, "0")}`;
}

/** Compteur compact : 950 → « 950 », 1 250 → « 1,3 k », 2 500 000 → « 2,5 M » (en : « 1.3K », « 2.5M »). */
export function formatCount(n: number | null | undefined, locale: Locale = "fr"): string {
  const v = Math.max(0, Math.floor(Number.isFinite(n) ? (n as number) : 0));
  const en = locale === "en";
  if (v < 1000) return String(v);
  const fmt = (x: number) => {
    const r = x >= 100 ? Math.round(x).toString() : x.toFixed(1).replace(/\.0$/, "");
    return en ? r : r.replace(".", ",");
  };
  const k = fmt(v / 1000);
  // 999 999 → « 1 M » (et non « 1000 k »)
  if (v < 1_000_000 && k !== "1000") return en ? `${k}K` : `${k} k`;
  return en ? `${fmt(v / 1_000_000)}M` : `${fmt(v / 1_000_000)} M`;
}

/**
 * Nom accessible d'une pastille d'action (icône seule) : « Partager, 12 partages » ;
 * l'action seule quand le compteur est nul. Les mots sont fournis déjà traduits.
 */
export function actionLabel(action: string, n: number | null | undefined, one: string, many: string, locale: Locale = "fr"): string {
  const v = Math.max(0, Math.floor(Number.isFinite(n) ? (n as number) : 0));
  return v > 0 ? `${action}, ${plural(v, one, many, locale)}` : action;
}

/** « 1 abonné », « 12 abonnés » (règle du pluriel de la langue ; mots fournis déjà traduits). */
export function plural(n: number, one: string, many: string, locale: Locale = "fr"): string {
  const form = new Intl.PluralRules(locale).select(n) === "one" ? one : many;
  return `${formatCount(n, locale)} ${form}`;
}

/** Montant avec séparateur de milliers : 2000 → « 2 000 FCFA » (fr, espace insécable fine), « 2,000 FCFA » (en). */
export function formatAmount(amount: number, symbol = "FCFA", locale: Locale = "fr"): string {
  const digits = Math.round(amount)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, locale === "en" ? "," : " ");
  return `${digits} ${symbol}`;
}

/**
 * Date relative courte (Intl) : « maintenant », « il y a 5 min », « hier », « 3 déc. » ;
 * en anglais : « now », « 5 minutes ago », « yesterday », « Dec 3 ».
 */
export function formatRelative(iso: string | null | undefined, now: Date = new Date(), locale: Locale = "fr"): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const diff = Math.max(0, (now.getTime() - d.getTime()) / 1000);
  // Unités courtes en français (« il y a 5 min »), longues en anglais (« 5 minutes ago »)
  const short = new Intl.RelativeTimeFormat(locale, { numeric: "auto", style: locale === "en" ? "long" : "short" });
  const long = new Intl.RelativeTimeFormat(locale, { numeric: "auto" });
  if (diff < 60) return long.format(0, "second");
  if (diff < 3600) return short.format(-Math.floor(diff / 60), "minute");
  if (diff < 86_400) return short.format(-Math.floor(diff / 3600), "hour");
  const days = Math.floor(diff / 86_400);
  if (days < 7) return long.format(-days, "day");
  const sameYear = d.getFullYear() === now.getFullYear();
  return new Intl.DateTimeFormat(locale, { day: "numeric", month: "short", ...(sameYear ? {} : { year: "numeric" }) }).format(d);
}

/** Date complète : « 3 décembre 2026 » / « December 3, 2026 » (options Intl en plus au besoin). */
export function formatDate(iso: string | Date | null | undefined, locale: Locale = "fr", opts: Intl.DateTimeFormatOptions = {}): string {
  if (!iso) return "";
  const d = iso instanceof Date ? iso : new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return new Intl.DateTimeFormat(locale, { day: "numeric", month: "long", year: "numeric", ...opts }).format(d);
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

/**
 * Moment de la journée pour la salutation (clé de `Common.greeting`) : en français « Bonjour »
 * jusqu'à 18 h puis « Bonsoir » (comme l'app) ; en anglais morning / afternoon / evening.
 */
export function greeting(now: Date = new Date()): "morning" | "afternoon" | "evening" {
  const h = now.getHours();
  return h < 12 ? "morning" : h < 18 ? "afternoon" : "evening";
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

/** Type de série (clé de `Common.seriesType`). */
export function seriesKind(type: string | null | undefined): "podcast" | "series" | "drama" {
  return type === "PODCAST" ? "podcast" : type === "DRAMA" ? "drama" : "series";
}
