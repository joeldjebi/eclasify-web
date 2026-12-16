import type { Metadata } from "next";
import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { LegalSections, type LegalSection } from "@/components/site/LegalSections";
import styles from "@/components/site/Site.module.css";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Legal.privacy");
  return {
    title: t("metaTitle"),
    description: t("metaDescription"),
    alternates: { canonical: "/confidentialite" },
  };
}

export default async function Confidentialite() {
  const t = await getTranslations("Legal");
  const sections = t.raw("privacy.sections") as LegalSection[];
  return (
    <article className={styles.legal}>
      <h1>{t("privacy.title")}</h1>
      <p className="muted">
        {t("updatedLabel")} : {t("updated")}
      </p>
      <p className="muted">{t("privacy.intro")}</p>
      <p className="muted">
        {t("privacy.deletionLead")}{" "}
        <Link href="/suppression-compte">{t("privacy.deletionLink")}</Link>.
      </p>
      <LegalSections sections={sections} />
      <nav className={styles.legalLinks} aria-label={t("privacy.title")}>
        <Link href="/cgu">{t("toTerms")}</Link>
        <Link href="/suppression-compte">{t("toDeletion")}</Link>
      </nav>
    </article>
  );
}
