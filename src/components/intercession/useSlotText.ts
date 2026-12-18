"use client";
import { useLocale, useTranslations } from "next-intl";
import { cityOf, listTimes } from "@/lib/intercession";
import type { CommitmentMode } from "@/lib/prayer";
import { zoneDiffers } from "@/lib/prayer";

/** « Chaque jour pendant 7 jours à 05:00 et 21:00 (heure d’Abidjan) » / « Une fois, à 20:00 (heure d’Abidjan) ». */
export function useSlotText(hideLocalZone = false) {
  const t = useTranslations("Intercession.slot");
  const locale = useLocale() === "en" ? "en" : "fr";
  return (slot: { mode: CommitmentMode; days: number; times: string[]; timezone: string }) => {
    const city = cityOf(slot.timezone);
    // Même fuseau que le navigateur : la mention « heure d'Abidjan » serait superflue
    if (hideLocalZone && !zoneDiffers(slot.timezone)) return t(slot.mode === "DAILY" ? "dailyLocal" : "onceLocal", { days: slot.days, times: listTimes(slot.times, locale) });
    return t(slot.mode === "DAILY" ? "daily" : "once", {
      days: slot.days,
      times: listTimes(slot.times, locale),
      zone: zoneOf(t, city),
    });
  };
}

/** « heure d’Abidjan » / « heure de Dakar » / « Abidjan time ». */
export function useZoneText() {
  const t = useTranslations("Intercession.slot");
  return (timezone: string) => zoneOf(t, cityOf(timezone));
}

function zoneOf(t: ReturnType<typeof useTranslations<"Intercession.slot">>, city: string) {
  return t("zoneVowel", { vowel: /^[aeiouyhàâéèêîôûAEIOUYH]/.test(city) ? "yes" : "no", city });
}
