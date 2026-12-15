"use client";
import { useLocale, useMessages } from "next-intl";
import { setRuntimeMessages } from "@/i18n/runtime";
import type { Messages } from "@/i18n/types";

/** Donne les messages de la langue en cours au code hors React (erreurs, lecteur, toasts). */
export function I18nBridge() {
  const locale = useLocale();
  const messages = useMessages() as unknown as Messages;
  // Navigateur seulement : côté serveur, l'état partagé du module mélangerait les requêtes.
  if (typeof window !== "undefined") setRuntimeMessages(locale, messages);
  return null;
}
