import type { Metadata } from "next";
import Link from "next/link";
import { getTranslations } from "next-intl/server";
import styles from "@/components/site/Site.module.css";

interface Step {
  title: string;
  items: string[];
}

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Legal.deletion");
  return {
    title: t("metaTitle"),
    description: t("metaDescription"),
    alternates: { canonical: "/suppression-compte" },
  };
}

function List({ items, ordered }: { items: string[]; ordered?: boolean }) {
  const Tag = ordered ? "ol" : "ul";
  return (
    <Tag className="muted">
      {items.map((i) => (
        <li key={i}>{i}</li>
      ))}
    </Tag>
  );
}

export default async function SuppressionCompte() {
  const t = await getTranslations("Legal");
  const d = (k: string) => t(`deletion.${k}`);
  const steps = t.raw("deletion.steps") as Step[];
  const list = (k: string) => t.raw(`deletion.${k}`) as string[];
  return (
    <article className={styles.legal}>
      <h1>{d("title")}</h1>
      <p className="muted">
        {t("updatedLabel")} : {t("updated")}
      </p>
      <p className="muted">{d("intro")}</p>

      <section className={styles.legalSection} id="compte">
        <h2>{d("stepsTitle")}</h2>
        {steps.map((s) => (
          <div key={s.title} className={styles.legalSteps}>
            <h3>{s.title}</h3>
            <List items={s.items} ordered />
          </div>
        ))}
      </section>

      <section className={styles.legalSection}>
        <h2>{d("delaysTitle")}</h2>
        <List items={list("delays")} />
      </section>

      <section className={styles.legalSection}>
        <h2>{d("deletedTitle")}</h2>
        <List items={list("deleted")} />
      </section>

      <section className={styles.legalSection}>
        <h2>{d("keptTitle")}</h2>
        <List items={list("kept")} />
      </section>

      <section className={styles.legalSection}>
        <h2>{d("limitTitle")}</h2>
        <p className="muted">{d("limit")}</p>
      </section>

      <section className={styles.legalSection} id="donnees">
        <h2>{d("dataTitle")}</h2>
        <p className="muted">{d("dataIntro")}</p>
        <List items={list("dataItems")} />
        <p className="muted">{d("dataKept")}</p>
      </section>

      <section className={styles.legalSection}>
        <h2>{d("moreTitle")}</h2>
        <nav className={styles.legalLinks} aria-label={d("moreTitle")}>
          <Link href="/confidentialite">{t("toPrivacy")}</Link>
          <Link href="/cgu">{t("toTerms")}</Link>
        </nav>
      </section>
    </article>
  );
}
