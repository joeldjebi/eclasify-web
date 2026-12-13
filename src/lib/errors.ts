/**
 * Messages d'erreur rassurants (règle du propriétaire : jamais de message rouge ni technique).
 * L'API renvoie déjà `message` en français lisible ; on le garde pour les erreurs « métier »
 * (4xx) et on le remplace par une phrase générique pour tout le reste.
 */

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

export const OFFLINE_MESSAGE =
  "Connexion instable : vérifiez votre réseau, nous réessayons dès que possible.";
export const GENERIC_MESSAGE =
  "Un petit contretemps de notre côté. Réessayez dans un instant.";
export const SESSION_MESSAGE = "Votre session a pris fin : reconnectez-vous pour continuer.";

/** Mots qui trahissent un message technique, à ne jamais afficher. */
const TECHNICAL = /(prisma|exception|stack|undefined|null|sql|econn|internal server|typeerror|\bat\s+\w+\.)/i;

export function friendlyMessage(status: number, body: ApiErrorBody | null | undefined): string {
  const raw = Array.isArray(body?.message) ? body?.message[0] : body?.message;
  if (status === 0) return OFFLINE_MESSAGE;
  if (status === 401) return SESSION_MESSAGE;
  if (status === 429) {
    const wait = typeof body?.retryAfterSec === "number" ? body.retryAfterSec : undefined;
    return wait
      ? `Patientez ${formatWait(wait)} avant de réessayer.`
      : "Beaucoup de demandes en peu de temps : patientez un instant avant de réessayer.";
  }
  if (status >= 500) return GENERIC_MESSAGE;
  if (status === 404) return raw && !TECHNICAL.test(raw) ? raw : "Ce contenu n'est plus disponible.";
  if (typeof raw === "string" && raw.trim() && raw.length <= 240 && !TECHNICAL.test(raw)) {
    return raw.trim();
  }
  return "Cette action n'a pas pu aboutir. Vérifiez les informations et réessayez.";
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
  if (err instanceof TypeError) return OFFLINE_MESSAGE; // fetch hors ligne
  return GENERIC_MESSAGE;
}
