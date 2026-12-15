import type { Locale } from "./config";
import type { Messages } from "./types";

/** Messages d'une langue (côté serveur seulement : rendu, BFF). */
export async function loadMessages(locale: Locale): Promise<Messages> {
  return locale === "en"
    ? ((await import("../../messages/en.json")).default as Messages)
    : (await import("../../messages/fr.json")).default;
}
