import { cookies, headers } from "next/headers";
import { getRequestConfig } from "next-intl/server";
import { isLocale, LOCALE_COOKIE, resolveLocale } from "./config";
import { loadMessages } from "./messages";

/** Langue de la requête (sans préfixe d'adresse) : cookie, puis navigateur, puis français. */
export async function requestLocale() {
  const [c, h] = await Promise.all([cookies(), headers()]);
  return resolveLocale(c.get(LOCALE_COOKIE)?.value, h.get("accept-language"));
}

export default getRequestConfig(async ({ locale: explicit }) => {
  const locale = isLocale(explicit) ? explicit : await requestLocale();
  return {
    locale,
    messages: await loadMessages(locale),
    // Afrique de l'Ouest et Centrale : l'heure affichée est celle du navigateur ; côté serveur, Abidjan (UTC).
    timeZone: "Africa/Abidjan",
  };
});
