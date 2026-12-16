import type { Metadata } from "next";
import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { LegalSections, type LegalSection } from "@/components/site/LegalSections";
import styles from "@/components/site/Site.module.css";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Legal.terms");
  return {
    title: t("metaTitle"),
    description: t("metaDescription"),
    alternates: { canonical: "/cgu" },
  };
}

export default async function Cgu() {
  const t = await getTranslations("Legal");
  const sections = t.raw("terms.sections") as LegalSection[];
  return (
    <article className={styles.legal}>
      <h1>{t("terms.title")}</h1>
      <p className="muted">
        {t("updatedLabel")} : {t("updated")}
      </p>
      <p className="muted">{t("terms.intro")}</p>
      <LegalSections sections={sections} />
      <nav className={styles.legalLinks} aria-label={t("terms.title")}>
        <Link href="/confidentialite">{t("toPrivacy")}</Link>
        <Link href="/suppression-compte">{t("toDeletion")}</Link>
      </nav>
    </article>
  );
}
