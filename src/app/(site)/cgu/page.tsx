import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import styles from "@/components/site/Site.module.css";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Legal.terms");
  return { title: t("metaTitle"), alternates: { canonical: "/cgu" } };
}

export default async function Cgu() {
  const t = await getTranslations("Legal");
  return (
    <article className={styles.legal}>
      <h1>{t("terms.title")}</h1>
      <p className="notice">{t("draft")}</p>
      <h2>{t("terms.purposeTitle")}</h2>
      <p className="muted">{t("terms.purpose")}</p>
      <h2>{t("terms.accountTitle")}</h2>
      <p className="muted">{t("terms.account")}</p>
      <h2>{t("terms.contentTitle")}</h2>
      <p className="muted">{t("terms.content")}</p>
      <h2>{t("terms.seedsTitle")}</h2>
      <p className="muted">{t("terms.seeds")}</p>
    </article>
  );
}
