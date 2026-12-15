/**
 * Traductions pour le code hors React côté navigateur (erreurs d'API, lecteur, toasts).
 * Les messages sont fournis par `I18nBridge` (à chaque rendu du fournisseur, donc après un
 * changement de langue) ; dans les tests, par `src/test/setup.tsx`. Côté serveur, ne pas
 * s'en servir : passer un traducteur explicite (voir `serverTranslator`).
 */
import { createTranslator } from "next-intl";
import { DEFAULT_LOCALE, type Locale } from "./config";
import type { Messages } from "./types";

export type Translate = (key: string, values?: Record<string, string | number | Date>) => string;

type RuntimeState = { locale: Locale; messages: Messages; t: Translate };
// Rangé sur globalThis : survit à un rechargement de module (tests avec vi.resetModules, HMR).
const store = globalThis as typeof globalThis & { __eclI18n?: RuntimeState };

export function setRuntimeMessages(locale: Locale, messages: Messages) {
  const cur = store.__eclI18n;
  if (cur?.locale === locale && cur.messages === messages) return;
  const t = createTranslator({ locale, messages }) as unknown as Translate;
  store.__eclI18n = { locale, messages, t };
}

/** Langue en cours côté navigateur (français par défaut). */
export function runtimeLocale(): Locale {
  return store.__eclI18n?.locale ?? DEFAULT_LOCALE;
}

/** Traduit une clé complète (« Errors.offline ») ; sans messages chargés, renvoie la clé. */
export const rt: Translate = (key, values) => (store.__eclI18n ? store.__eclI18n.t(key, values) : key);

/** Traducteur limité à un espace de noms. */
export function translatorFor(messages: Messages, locale: Locale, namespace?: string): Translate {
  return createTranslator({ locale, messages, namespace: namespace as never }) as unknown as Translate;
}
