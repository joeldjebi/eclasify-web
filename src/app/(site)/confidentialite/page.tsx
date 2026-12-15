import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import styles from "@/components/site/Site.module.css";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Legal.privacy");
  return { title: t("metaTitle"), alternates: { canonical: "/confidentialite" } };
}

export default async function Confidentialite() {
  const t = await getTranslations("Legal");
  return (
    <article className={styles.legal}>
      <h1>{t("privacy.title")}</h1>
      <p className="notice">{t("draft")}</p>
      <h2>{t("privacy.dataTitle")}</h2>
      <p className="muted">{t("privacy.data")}</p>
      <h2>{t("privacy.audienceTitle")}</h2>
      <p className="muted">{t("privacy.audience")}</p>
      <h2>{t("privacy.prayerTitle")}</h2>
      <p className="muted">{t("privacy.prayer")}</p>
      <h2>{t("privacy.wallTitle")}</h2>
      <p className="muted">{t("privacy.wall")}</p>
      <h2>{t("privacy.cookiesTitle")}</h2>
      <p className="muted">{t("privacy.cookies")}</p>
      <h2>{t("privacy.rightsTitle")}</h2>
      <p className="muted">{t("privacy.rights")}</p>
    </article>
  );
}
