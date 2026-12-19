import type { Metadata } from "next";
import Link from "next/link";
import { getLocale, getTranslations } from "next-intl/server";
import { Icon, type IconName } from "@/components/Icon";
import { StoreButtons } from "@/components/StoreButtons";
import { Community } from "@/components/site/Community";
import { Faq, type FaqItem } from "@/components/site/Faq";
import styles from "@/components/site/Landing.module.css";
import { OG_LOCALE, type Locale } from "@/i18n/config";
import { PRO_URL, SITE_NAME, SITE_URL } from "@/lib/config";

export const revalidate = 300;

export async function generateMetadata(): Promise<Metadata> {
  const locale = (await getLocale()) as Locale;
  const tm = await getTranslations("Metadata");
  const t = await getTranslations("Landing");
  const title = `${SITE_NAME} · ${tm("tagline")}`;
  const description = t("metaDescription");
  return {
    title: { absolute: title },
    description,
    alternates: { canonical: "/" },
    openGraph: { type: "website", siteName: SITE_NAME, locale: OG_LOCALE[locale], url: "/", title, description },
    twitter: { card: "summary_large_image", title, description },
  };
}

/** Clés des questions fréquentes (textes dans `Faq.<clé>.q` / `.a`). */
const FAQ_KEYS = ["free", "account", "data", "offline", "church", "abroad"] as const;

const WHY: { icon: IconName; key: "data" | "offline" | "branches" | "africa" }[] = [
  { icon: "headphones", key: "data" },
  { icon: "download", key: "offline" },
  { icon: "church", key: "branches" },
  { icon: "globe", key: "africa" },
];

const FOR_BELIEVERS: { icon: IconName; key: "listen" | "follow" | "testify" | "share" }[] = [
  { icon: "play", key: "listen" },
  { icon: "users", key: "follow" },
  { icon: "handHeart", key: "testify" },
  { icon: "whatsapp", key: "share" },
];

const FOR_CHURCHES: { icon: IconName; key: "publish" | "series" | "manage" | "audience" }[] = [
  { icon: "mic", key: "publish" },
  { icon: "layers", key: "series" },
  { icon: "church", key: "manage" },
  { icon: "trendUp", key: "audience" },
];

function Checklist({ items }: { items: { icon: IconName; text: string }[] }) {
  return (
    <ul className={styles.checklist}>
      {items.map((s) => (
        <li key={s.text}>
          <span className={styles.checkIcon}>
            <Icon name={s.icon} size={20} />
          </span>
          <span>{s.text}</span>
        </li>
      ))}
    </ul>
  );
}

export default async function Landing() {
  const locale = await getLocale();
  const t = await getTranslations("Landing");
  const tf = await getTranslations("Faq");
  const tm = await getTranslations("Metadata");
  const FAQ: FaqItem[] = FAQ_KEYS.map((k) => ({ q: tf(`${k}.q`), a: tf(`${k}.a`) }));
  const believers = FOR_BELIEVERS.map((b) => ({ icon: b.icon, text: t(`how.believers.${b.key}`) }));
  const churches = FOR_CHURCHES.map((c) => ({ icon: c.icon, text: t(`how.churches.${c.key}`) }));
  const jsonLd = [
    {
      "@context": "https://schema.org",
      "@type": "WebSite",
      name: SITE_NAME,
      url: SITE_URL,
      description: t("metaDescription"),
      inLanguage: locale,
      potentialAction: {
        "@type": "SearchAction",
        target: `${SITE_URL}/recherche?q={search_term_string}`,
        "query-input": "required name=search_term_string",
      },
    },
    { "@context": "https://schema.org", "@type": "Organization", name: SITE_NAME, url: SITE_URL, logo: `${SITE_URL}/icon-512.png` },
    {
      "@context": "https://schema.org",
      "@type": "FAQPage",
      mainEntity: FAQ.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })),
    },
  ];

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />

      <section className={styles.hero} aria-labelledby="hero-title">
        <p className={styles.kicker}>{t("hero.kicker")}</p>
        <h1 id="hero-title" className={styles.heroTitle}>
          {tm("tagline")}
        </h1>
        <p className={styles.heroLead}>{t("hero.lead")}</p>
        <div className={styles.heroCtas}>
          <Link href="/accueil" className="btn btn-primary btn-lg">
            <Icon name="play" size={18} /> {t("hero.listen")}
          </Link>
          <a href={PRO_URL} className="btn btn-soft btn-lg">
            {t("hero.register")}
          </a>
        </div>
        <p className={styles.heroNote}>{t("hero.note")}</p>
      </section>

      <section id="pourquoi" className={styles.block} aria-labelledby="pourquoi-title">
        <div className={styles.head}>
          <p className={styles.kicker}>{t("why.kicker")}</p>
          <h2 id="pourquoi-title" className={styles.h2}>
            {t("why.title")}
          </h2>
          <p className={styles.lead}>{t("why.lead")}</p>
        </div>
        <ul className={styles.why}>
          {WHY.map((w) => (
            <li key={w.key} className={styles.whyCard}>
              <span className={styles.whyIcon}>
                <Icon name={w.icon} size={24} />
              </span>
              <h3 className={styles.cardTitle}>{t(`why.${w.key}.title`)}</h3>
              <p className={styles.cardText}>{t(`why.${w.key}.text`)}</p>
            </li>
          ))}
        </ul>
      </section>

      <section id="comment-ca-marche" className={styles.block} aria-labelledby="ccm-title">
        <div className={styles.head}>
          <p className={styles.kicker}>{t("how.kicker")}</p>
          <h2 id="ccm-title" className={styles.h2}>
            {t("how.title")}
          </h2>
        </div>
        <div className={styles.twoCols}>
          <div className={styles.panel}>
            <h3 className={styles.panelTitle}>{t("how.believersTitle")}</h3>
            <Checklist items={believers} />
            <Link href="/accueil" className="btn btn-primary">
              {t("hero.listen")}
            </Link>
          </div>
          <div id="eglises" className={styles.panel}>
            <h3 className={styles.panelTitle}>{t("how.churchesTitle")}</h3>
            <Checklist items={churches} />
            <a href={PRO_URL} className="btn btn-soft">
              {t("hero.register")}
            </a>
          </div>
        </div>
      </section>

      <Community />

      <section id="application" className={styles.block} aria-labelledby="appli-title">
        <div className={styles.appBand}>
          <div>
            <h2 id="appli-title" className={styles.h2}>
              {t("app.title")}
            </h2>
            <p className={styles.lead}>{t("app.lead")}</p>
          </div>
          <StoreButtons />
        </div>
      </section>

      <section id="faq" className={styles.block} aria-labelledby="faq-title">
        <div className={styles.head}>
          <h2 id="faq-title" className={styles.h2}>
            {t("faqTitle")}
          </h2>
        </div>
        <Faq items={FAQ} />
      </section>
    </>
  );
}
