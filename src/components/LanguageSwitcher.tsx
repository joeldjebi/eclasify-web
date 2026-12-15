"use client";
import { useLocale, useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { LOCALES, type Locale } from "@/i18n/config";
import { changeLocale } from "@/lib/client/locale";
import { toast } from "@/lib/client/toast";
import styles from "./LanguageSwitcher.module.css";

/**
 * Sélecteur FR / EN (contrôle segmenté discret). Écrit le cookie, enregistre la langue sur le
 * compte si le fidèle est connecté, puis rafraîchit la page : le serveur relit la langue et
 * l'API renvoie les données traduites.
 */
export function LanguageSwitcher({ className, compact = false }: { className?: string; compact?: boolean }) {
  const locale = useLocale();
  const t = useTranslations("LanguageSwitcher");
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  const choose = (next: Locale) => {
    if (next === locale || pending) return;
    startTransition(async () => {
      const saved = await changeLocale(next);
      if (!saved) toast(t("saveFailed"));
      router.refresh();
    });
  };

  return (
    <div
      className={[styles.switcher, compact ? styles.compact : "", className].filter(Boolean).join(" ")}
      role="group"
      aria-label={t("choose")}
      aria-busy={pending || undefined}
      data-pending={pending || undefined}
    >
      {LOCALES.map((l) => (
        <button
          key={l}
          type="button"
          className={styles.option}
          aria-pressed={l === locale}
          lang={l}
          title={t(l)}
          onClick={() => choose(l)}
        >
          <span aria-hidden="true">{t(`short.${l}`)}</span>
          <span className="sr-only">{t(l)}</span>
        </button>
      ))}
    </div>
  );
}
