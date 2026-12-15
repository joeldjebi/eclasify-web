import Link from "next/link";
import { useTranslations } from "next-intl";
import { LanguageSwitcher } from "../LanguageSwitcher";
import { Logo } from "../Logo";
import { ThemeToggle } from "../ThemeToggle";
import styles from "./Site.module.css";

export function SiteHeader() {
  const t = useTranslations("SiteHeader");
  return (
    <header className={styles.header}>
      <div className={styles.headerInner}>
        <Logo />
        <nav className={styles.headerNav} aria-label={t("sections")}>
          <Link href="/#pourquoi">{t("why")}</Link>
          <Link href="/#eglises">{t("churches")}</Link>
          <Link href="/#communaute">{t("community")}</Link>
          <Link href="/#faq">{t("faq")}</Link>
        </nav>
        <div className={styles.headerActions}>
          <LanguageSwitcher compact className={styles.headerLang} />
          <ThemeToggle />
          <Link href="/accueil" className="btn btn-primary btn-sm">
            {t("listen")}
          </Link>
        </div>
      </div>
    </header>
  );
}
