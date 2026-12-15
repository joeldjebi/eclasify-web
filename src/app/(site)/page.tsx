import type { Metadata } from "next";
import Link from "next/link";
import { Icon, type IconName } from "@/components/Icon";
import { StoreButtons } from "@/components/StoreButtons";
import { Community } from "@/components/site/Community";
import { Faq, type FaqItem } from "@/components/site/Faq";
import styles from "@/components/site/Landing.module.css";
import { PRO_URL, SITE_NAME, SITE_TAGLINE, SITE_URL } from "@/lib/config";

export const revalidate = 300;

const TITLE = `${SITE_NAME} · ${SITE_TAGLINE}`;
const DESCRIPTION =
  "Eclesify réunit les prédications audio et vidéo des églises d'Afrique francophone : séries, lives, pasteurs et branches. Audio léger, écoute hors connexion, en français.";

export const metadata: Metadata = {
  title: { absolute: TITLE },
  description: DESCRIPTION,
  alternates: { canonical: "/" },
  openGraph: { type: "website", siteName: SITE_NAME, locale: "fr_FR", url: "/", title: TITLE, description: DESCRIPTION },
  twitter: { card: "summary_large_image", title: TITLE, description: DESCRIPTION },
};

const FAQ: FaqItem[] = [
  {
    q: "Eclesify est-il gratuit ?",
    a: "Oui. Écouter, regarder et suivre vos églises est gratuit. Soutenir votre église reste libre et facultatif.",
  },
  {
    q: "Faut-il un compte pour écouter ?",
    a: "Non. Un compte (votre numéro et un code reçu par SMS) sert seulement à retrouver vos abonnements, favoris et reprises de lecture.",
  },
  {
    q: "Est-ce que cela consomme beaucoup de données ?",
    a: "Peu : un message d'une heure en audio pèse environ 30 Mo. Les vidéos ne démarrent jamais seules et peuvent s'écouter en audio seul.",
  },
  {
    q: "Puis-je écouter sans connexion ?",
    a: "Oui, avec l'application : téléchargez vos messages, en Wi-Fi si vous le souhaitez, puis écoutez-les hors ligne.",
  },
  {
    q: "Mon église peut-elle publier ses prédications ?",
    a: "Oui. Inscrivez-la sur l'espace des églises : après vérification, vos branches et vos pasteurs publient messages, séries et lives.",
  },
  {
    q: "Puis-je écouter depuis l'étranger ou sur ordinateur ?",
    a: "Oui. Eclesify fonctionne partout, sur téléphone comme sur ordinateur : la diaspora garde le lien avec son église.",
  },
];

const WHY: { icon: IconName; title: string; text: string }[] = [
  {
    icon: "headphones",
    title: "Pensé pour la data chère",
    text: "Audio léger, environ 30 Mo par heure. Les vidéos ne démarrent jamais seules et s'écoutent en audio seul.",
  },
  {
    icon: "download",
    title: "Même sans connexion",
    text: "Téléchargez les messages dans l'application et écoutez-les hors ligne, au bureau comme en voyage.",
  },
  {
    icon: "church",
    title: "Une église, toutes ses branches",
    text: "Le siège et chaque branche publient sur une même page vérifiée, avec leurs pasteurs, séries et lives.",
  },
  {
    icon: "globe",
    title: "En français, pour l'Afrique",
    text: "Connexion par numéro de téléphone, mobile money, et la diaspora reste reliée à son église d'origine.",
  },
];

const FOR_BELIEVERS: { icon: IconName; text: string }[] = [
  { icon: "play", text: "Écoutez prédications, séries et lives, et reprenez là où vous vous étiez arrêté." },
  { icon: "users", text: "Suivez vos pasteurs et vos églises pour ne manquer aucun message." },
  { icon: "handHeart", text: "Témoignez de ce qu'un message a changé dans votre vie." },
  { icon: "whatsapp", text: "Partagez un message en un geste sur WhatsApp." },
];

const FOR_CHURCHES: { icon: IconName; text: string }[] = [
  { icon: "mic", text: "Publiez vos cultes en audio ou en vidéo : nous préparons des versions légères." },
  { icon: "layers", text: "Organisez vos séries et diffusez vos lives." },
  { icon: "church", text: "Gérez le siège, les branches et l'équipe depuis un seul espace." },
  { icon: "trendUp", text: "Suivez votre audience et les témoignages de vos fidèles." },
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

export default function Landing() {
  const jsonLd = [
    {
      "@context": "https://schema.org",
      "@type": "WebSite",
      name: SITE_NAME,
      url: SITE_URL,
      description: DESCRIPTION,
      inLanguage: "fr",
      potentialAction: {
        "@type": "SearchAction",
        target: `${SITE_URL}/recherche?q={search_term_string}`,
        "query-input": "required name=search_term_string",
      },
    },
    { "@context": "https://schema.org", "@type": "Organization", name: SITE_NAME, url: SITE_URL, logo: `${SITE_URL}/icon.svg` },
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
        <p className={styles.kicker}>Pour les églises d&apos;Afrique francophone</p>
        <h1 id="hero-title" className={styles.heroTitle}>
          {SITE_TAGLINE}
        </h1>
        <p className={styles.heroLead}>
          Eclesify réunit les prédications audio et vidéo, les séries et les lives de vos églises et de leurs branches.
          Écoutez partout, même avec peu de data.
        </p>
        <div className={styles.heroCtas}>
          <Link href="/accueil" className="btn btn-primary btn-lg">
            <Icon name="play" size={18} /> Écouter sur le web
          </Link>
          <a href={PRO_URL} className="btn btn-soft btn-lg">
            Inscrire mon église
          </a>
        </div>
        <p className={styles.heroNote}>Gratuit · Sans compte pour écouter · Téléphone et ordinateur</p>
      </section>

      <section id="pourquoi" className={styles.block} aria-labelledby="pourquoi-title">
        <div className={styles.head}>
          <p className={styles.kicker}>Pourquoi Eclesify</p>
          <h2 id="pourquoi-title" className={styles.h2}>
            La Parole, accessible à tous
          </h2>
          <p className={styles.lead}>
            Beaucoup de messages restent dans la salle du culte ou se perdent dans les groupes WhatsApp. Eclesify les
            rassemble au même endroit, pensé pour les réalités de l&apos;Afrique francophone.
          </p>
        </div>
        <ul className={styles.why}>
          {WHY.map((w) => (
            <li key={w.title} className={styles.whyCard}>
              <span className={styles.whyIcon}>
                <Icon name={w.icon} size={24} />
              </span>
              <h3 className={styles.cardTitle}>{w.title}</h3>
              <p className={styles.cardText}>{w.text}</p>
            </li>
          ))}
        </ul>
      </section>

      <section id="comment-ca-marche" className={styles.block} aria-labelledby="ccm-title">
        <div className={styles.head}>
          <p className={styles.kicker}>Comment ça marche</p>
          <h2 id="ccm-title" className={styles.h2}>
            Une plateforme, deux usages
          </h2>
        </div>
        <div className={styles.twoCols}>
          <div className={styles.panel}>
            <h3 className={styles.panelTitle}>Pour les fidèles</h3>
            <Checklist items={FOR_BELIEVERS} />
            <Link href="/accueil" className="btn btn-primary">
              Écouter sur le web
            </Link>
          </div>
          <div id="eglises" className={styles.panel}>
            <h3 className={styles.panelTitle}>Pour les églises</h3>
            <Checklist items={FOR_CHURCHES} />
            <a href={PRO_URL} className="btn btn-soft">
              Inscrire mon église
            </a>
          </div>
        </div>
      </section>

      <Community />

      <section id="application" className={styles.block} aria-labelledby="appli-title">
        <div className={styles.appBand}>
          <div>
            <h2 id="appli-title" className={styles.h2}>
              Emportez vos prédications partout
            </h2>
            <p className={styles.lead}>
              L&apos;application permet d&apos;écouter hors connexion, en téléchargeant en Wi-Fi uniquement si vous le
              souhaitez.
            </p>
          </div>
          <StoreButtons />
        </div>
      </section>

      <section id="faq" className={styles.block} aria-labelledby="faq-title">
        <div className={styles.head}>
          <h2 id="faq-title" className={styles.h2}>
            Questions fréquentes
          </h2>
        </div>
        <Faq items={FAQ} />
      </section>
    </>
  );
}
