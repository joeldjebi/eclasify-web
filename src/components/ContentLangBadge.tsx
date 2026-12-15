import { useLocale, useTranslations } from "next-intl";
import type { ContentLanguage } from "@/lib/types";
import styles from "./ContentLangBadge.module.css";

/** Le contenu est-il dans une autre langue que l'interface ? (langue absente : rien à signaler) */
export function differsFromUi(language: ContentLanguage | null | undefined, uiLocale: string): language is ContentLanguage {
  return (language === "fr" || language === "en") && language !== uiLocale;
}

/**
 * Petite pastille « FR » / « EN » sur un message ou une série, affichée SEULEMENT quand la langue
 * du contenu diffère de celle de l'interface. Utilisable côté serveur comme côté navigateur.
 */
export function ContentLangBadge({ language, className }: { language: ContentLanguage | null | undefined; className?: string }) {
  const locale = useLocale();
  const t = useTranslations("ContentLanguage");
  if (!differsFromUi(language, locale)) return null;
  return (
    <span className={[styles.badge, className].filter(Boolean).join(" ")} lang={language} title={t(`badgeLabel.${language}`)}>
      <span aria-hidden="true">{t(`badge.${language}`)}</span>
      <span className="sr-only">{t(`badgeLabel.${language}`)}</span>
    </span>
  );
}
