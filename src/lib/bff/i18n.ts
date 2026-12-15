/** Messages du BFF dans la langue de la requête (cookie NEXT_LOCALE, puis Accept-Language). */
import { loadMessages } from "@/i18n/messages";
import { translatorFor, type Translate } from "@/i18n/runtime";
import { requestLocaleOf } from "./core";

export async function bffTranslator(headers: Headers, namespace: "Bff" | "Errors"): Promise<Translate> {
  const locale = requestLocaleOf(headers);
  return translatorFor(await loadMessages(locale), locale, namespace);
}
