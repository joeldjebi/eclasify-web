/**
 * Messages d'erreur rassurants (règle du propriétaire : jamais de message rouge ni technique).
 * L'API renvoie déjà `message` lisible dans la langue demandée ; on le garde pour les erreurs
 * « métier » (4xx) et on le remplace par une phrase générique pour tout le reste.
 */
import { rt, type Translate } from "@/i18n/runtime";

export interface ApiErrorBody {
  statusCode?: number;
  message?: string | string[];
  errorCode?: string;
  code?: string;
  retryAfterSec?: number;
  [key: string]: unknown;
}

export class ApiError extends Error {
  readonly status: number;
  readonly body: ApiErrorBody;
  constructor(status: number, body: ApiErrorBody = {}) {
    super(friendlyMessage(status, body));
    this.name = "ApiError";
    this.status = status;
    this.body = body;
  }
  get retryAfterSec(): number | undefined {
    const v = this.body.retryAfterSec;
    return typeof v === "number" && v > 0 ? v : undefined;
  }
  get code(): string | undefined {
    return this.body.errorCode ?? this.body.code;
  }
}

/** Traduction des messages d'erreur : `rt` (navigateur), ou un traducteur explicite (serveur, espace « Errors »). */
function tr(t: Translate | undefined, key: string, values?: Record<string, string | number>): string {
  return t ? t(key, values) : rt(`Errors.${key}`, values);
}

export const offlineMessage = (t?: Translate) => tr(t, "offline");
export const genericMessage = (t?: Translate) => tr(t, "generic");
export const sessionMessage = (t?: Translate) => tr(t, "session");

/** Mots qui trahissent un message technique, à ne jamais afficher. */
const TECHNICAL = /(prisma|exception|stack|undefined|null|sql|econn|internal server|typeerror|\bat\s+\w+\.)/i;

/**
 * L'API renvoie ses messages « métier » dans la langue de la requête (en-tête Accept-Language
 * posé par le BFF) : on les garde tels quels pour les 4xx.
 */
export function friendlyMessage(status: number, body: ApiErrorBody | null | undefined, t?: Translate): string {
  const raw = Array.isArray(body?.message) ? body?.message[0] : body?.message;
  if (status === 0) return offlineMessage(t);
  if (status === 401) return sessionMessage(t);
  if (status === 429) {
    const wait = typeof body?.retryAfterSec === "number" ? body.retryAfterSec : undefined;
    return wait ? tr(t, "waitBeforeRetry", { wait: formatWait(wait) }) : tr(t, "tooManyRequests");
  }
  if (status >= 500) return genericMessage(t);
  if (status === 404) return raw && !TECHNICAL.test(raw) ? raw : tr(t, "notFound");
  if (typeof raw === "string" && raw.trim() && raw.length <= 240 && !TECHNICAL.test(raw)) {
    return raw.trim();
  }
  return tr(t, "actionFailed");
}

export function formatWait(sec: number): string {
  const s = Math.ceil(sec);
  if (s < 60) return `${s} s`;
  const m = Math.ceil(s / 60);
  return `${m} min`;
}

/** Message à afficher pour n'importe quelle erreur attrapée. */
export function messageOf(err: unknown): string {
  if (err instanceof ApiError) return err.message;
  if (err instanceof TypeError) return offlineMessage(); // fetch hors ligne
  return genericMessage();
}
