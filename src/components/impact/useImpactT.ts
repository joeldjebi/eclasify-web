"use client";
import { useTranslations } from "next-intl";
import type { Translate } from "@/i18n/runtime";

/** Traducteur de l'espace « Impact » au format attendu par `@/lib/impact` (clés dynamiques). */
export function useImpactT(): Translate {
  return useTranslations("Impact") as unknown as Translate;
}
