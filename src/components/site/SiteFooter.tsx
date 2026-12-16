import Link from "next/link";
import { useTranslations } from "next-intl";
import { PRO_URL } from "@/lib/config";
import { LanguageSwitcher } from "../LanguageSwitcher";
import { Logotype } from "../Logo";
import styles from "./Site.module.css";

export function SiteFooter() {
  const t = useTranslations("SiteFooter");
  return (
    <footer className={styles.footer}>
      <div className={styles.footerInner}>
        <div className={styles.footerBrand}>
          <Logotype height={28} />
          <p className="muted">{t("tagline")}</p>
          <LanguageSwitcher className={styles.footerLang} />
        </div>
        <nav aria-label={t("listen")}>
          <p className={styles.footerTitle}>{t("listen")}</p>
          <Link href="/accueil">{t("home")}</Link>
          <Link href="/explorer">{t("explore")}</Link>
          <Link href="/tendances">{t("trending")}</Link>
        </nav>
        <nav aria-label={t("churches")}>
          <p className={styles.footerTitle}>{t("churches")}</p>
          <a href={PRO_URL}>{t("register")}</a>
          <a href={PRO_URL}>{t("churchSpace")}</a>
        </nav>
        <nav aria-label={t("legal")}>
          <p className={styles.footerTitle}>{t("info")}</p>
          <Link href="/cgu">{t("terms")}</Link>
          <Link href="/confidentialite">{t("privacy")}</Link>
          <Link href="/suppression-compte">{t("deletion")}</Link>
        </nav>
      </div>
      <p className={styles.copy}>{t("copy", { year: new Date().getFullYear() })}</p>
    </footer>
  );
}
