import type { Metadata } from "next";
import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { PrayerWallBoard } from "@/components/prayer/PrayerWall";
import styles from "@/components/prayer/Prayer.module.css";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Prayer.wall");
  return { title: t("metaTitle"), alternates: { canonical: "/mur-de-priere" } };
}

/** Mur de prière : lisible sans compte ; pour prier ou signaler, il faut se connecter. */
export default async function MurDePriere() {
  const t = await getTranslations("Prayer.wall");
  return (
    <div className="page">
      <div className={`${styles.wrap} ${styles.wide}`}>
        <header className={styles.head}>
          <h1 className={styles.title}>{t("title")}</h1>
          <p className={styles.lead}>{t("lead")}</p>
        </header>
        <div className={styles.actions}>
          <Link href="/priere" className="btn btn-primary">
            {t("ask")}
          </Link>
        </div>
        <PrayerWallBoard />
      </div>
    </div>
  );
}
