/** Aides de test i18n : langue des rendus (français par défaut) et fournisseur next-intl. */
import { NextIntlClientProvider } from "next-intl";
import en from "../../messages/en.json";
import fr from "../../messages/fr.json";
import type { Locale } from "@/i18n/config";
import { setRuntimeMessages } from "@/i18n/runtime";
import type { Messages } from "@/i18n/types";

export const MESSAGES: Record<Locale, Messages> = { fr, en: en as Messages };

let testLocale: Locale = "fr";

/** Change la langue des rendus suivants (et du code hors React : erreurs, lecteur). */
export function setTestLocale(locale: Locale) {
  testLocale = locale;
  setRuntimeMessages(locale, MESSAGES[locale]);
}

export function getTestLocale(): Locale {
  return testLocale;
}

export function IntlWrapper({ children }: { children: React.ReactNode }) {
  return (
    <NextIntlClientProvider locale={testLocale} messages={MESSAGES[testLocale]} timeZone="Africa/Abidjan">
      {children}
    </NextIntlClientProvider>
  );
}
