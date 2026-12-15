"use client";
import { useTranslations } from "next-intl";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { CONTENT_LANGUAGE_PARAM, parseContentLanguage } from "@/lib/content-language";
import { Icon } from "./Icon";
import styles from "./ContentLanguageFilter.module.css";

/**
 * Filtre discret de la langue des messages : « Toutes les langues / Français / English ».
 * Met à jour `?language=` (absent = toutes) et revient à la première page de résultats.
 */
export function ContentLanguageFilter({ className }: { className?: string }) {
  const t = useTranslations("ContentLanguage");
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const value = parseContentLanguage(params.get(CONTENT_LANGUAGE_PARAM)) ?? "";
  return (
    <label className={[styles.filter, className].filter(Boolean).join(" ")}>
      <Icon name="globe" size={15} />
      <span className="sr-only">{t("filterLabel")}</span>
      <select
        className={styles.select}
        value={value}
        onChange={(e) => {
          const sp = new URLSearchParams(params.toString());
          if (e.target.value) sp.set(CONTENT_LANGUAGE_PARAM, e.target.value);
          else sp.delete(CONTENT_LANGUAGE_PARAM);
          sp.delete("page");
          const q = sp.toString();
          router.replace(q ? `${pathname}?${q}` : pathname, { scroll: false });
        }}
      >
        <option value="">{t("all")}</option>
        <option value="fr" lang="fr">
          {t("fr")}
        </option>
        <option value="en" lang="en">
          {t("en")}
        </option>
      </select>
    </label>
  );
}
