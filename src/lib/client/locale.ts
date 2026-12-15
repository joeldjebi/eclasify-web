/**
 * Langue de l'interface côté navigateur : cookie NEXT_LOCALE (lu par le serveur au rendu et par
 * le BFF) et langue du compte (`PATCH /auth/me { locale }`).
 */
import { isLocale, localeCookieString, type Locale } from "@/i18n/config";
import type { Me } from "../types";
import { api, getSession, setMe } from "./session";

export function writeLocaleCookie(locale: Locale) {
  if (typeof document === "undefined") return;
  document.cookie = localeCookieString(locale, location.protocol === "https:");
}

/**
 * Change la langue : cookie, puis langue du compte si le fidèle est connecté.
 * Renvoie `false` si l'enregistrement sur le compte a échoué (la langue change quand même ici).
 * L'appelant rafraîchit ensuite la page (`router.refresh()`) pour recharger les données traduites.
 */
export async function changeLocale(locale: Locale): Promise<boolean> {
  writeLocaleCookie(locale);
  const { status, me } = getSession();
  if (status !== "authenticated" || !me) return true;
  // Mise à jour locale d'abord : la synchronisation « langue du compte » ne doit pas revenir en arrière
  setMe({ ...me, locale });
  try {
    const updated = await api<Me>("auth/me", { method: "PATCH", body: { locale }, auth: true });
    if (updated && typeof updated === "object" && "id" in updated) setMe({ ...updated, locale });
    return true;
  } catch {
    return false;
  }
}

/** Langue du compte à reprendre à la connexion : seulement si elle existe et diffère de l'interface. */
export function accountLocaleToApply(me: Pick<Me, "locale"> | null | undefined, current: Locale): Locale | null {
  const l = me?.locale;
  return isLocale(l) && l !== current ? l : null;
}
