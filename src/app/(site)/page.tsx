import type { Metadata } from "next";
import Link from "next/link";
import { ChurchTile, PreacherTile } from "@/components/Cards";
import { Cover } from "@/components/Cover";
import { Icon, type IconName } from "@/components/Icon";
import { Thumb, VideoCard } from "@/components/feed/VideoCard";
import { StoreButtons } from "@/components/StoreButtons";
import styles from "@/components/site/Site.module.css";
import { getFeatured, getOrganizations, getPreachers, getRankings, getTeachings } from "@/lib/api-server";
import { formatClock } from "@/lib/format";
import { PRO_URL, SITE_DESCRIPTION, SITE_NAME, SITE_TAGLINE, SITE_URL } from "@/lib/config";
import type { Teaching } from "@/lib/types";

export const revalidate = 300;

export const metadata: Metadata = {
  title: { absolute: `${SITE_NAME} · ${SITE_TAGLINE}` },
  description: SITE_DESCRIPTION,
  alternates: { canonical: "/" },
};

const FAQ: { q: string; a: string }[] = [
  {
    q: "Eclesify est-il gratuit pour les fidèles ?",
    a: "Oui. Écouter, regarder, aimer, commenter et suivre vos églises est gratuit. Vous pouvez soutenir une église par une semence, uniquement si vous le souhaitez.",
  },
  {
    q: "Faut-il un compte pour écouter ?",
    a: "Non, vous pouvez écouter tout de suite. Un compte (votre numéro de téléphone et un code reçu par SMS) permet de retrouver vos favoris, vos abonnements et votre reprise de lecture sur tous vos appareils.",
  },
  {
    q: "Est-ce que cela consomme beaucoup de données ?",
    a: "Eclesify privilégie l'audio, léger : un message d'une heure consomme environ 30 Mo. Les vidéos ne démarrent jamais toutes seules et peuvent être écoutées en « audio seul ».",
  },
  {
    q: "Comment fonctionne une semence ?",
    a: "Vous choisissez un montant et votre moyen de paiement (Orange Money, MTN MoMo, Moov Money, Wave ou carte). Le paiement est sécurisé par FineoPay et la semence va directement à l'église du message.",
  },
  {
    q: "Mon église peut-elle publier ses prédications ?",
    a: "Oui. Inscrivez votre église sur l'espace Pro : après vérification, vos pasteurs publient leurs messages audio et vidéo, organisent leurs séries et suivent leur audience.",
  },
  {
    q: "Puis-je écouter sur ordinateur ?",
    a: "Oui, comme sur YouTube ou Spotify : ouvrez le site, la lecture continue pendant que vous naviguez, avec les touches multimédia de votre clavier.",
  },
];

const BELIEVER_STEPS: { icon: IconName; title: string; text: string }[] = [
  { icon: "search", title: "Trouvez votre église", text: "Recherchez votre église, votre pasteur ou un thème : foi, famille, guérison, prospérité…" },
  { icon: "headphones", title: "Écoutez partout", text: "Audio léger ou vidéo, reprise là où vous vous étiez arrêté, sur téléphone comme sur ordinateur." },
  { icon: "seed", title: "Partagez et semez", text: "Partagez un message sur WhatsApp et soutenez votre église en quelques secondes." },
];

const CHURCH_STEPS: { icon: IconName; title: string; text: string }[] = [
  { icon: "church", title: "Inscrivez votre église", text: "Créez votre espace, ajoutez vos branches et votre équipe. Nous vérifions chaque église." },
  { icon: "mic", title: "Publiez vos messages", text: "Envoyez l'audio ou la vidéo du culte : nous préparons des versions légères pour vos fidèles." },
  { icon: "trendUp", title: "Grandissez", text: "Suivez votre audience et recevez les semences de vos fidèles, en toute transparence." },
];

function uniqueMedia(lists: (Teaching[] | undefined)[], max: number): Teaching[] {
  const seen = new Set<string>();
  const out: Teaching[] = [];
  for (const l of lists)
    for (const t of l ?? []) {
      if (!t.mediaKind || seen.has(t.id)) continue;
      seen.add(t.id);
      out.push(t);
      if (out.length >= max) return out;
    }
  return out;
}

export default async function Landing() {
  const [featured, trending, latest, preachers, orgs] = await Promise.all([
    getFeatured(),
    getRankings("trending", 7, 12),
    getTeachings({ limit: 16 }),
    getPreachers({ limit: 8 }),
    getOrganizations({ limit: 6 }),
  ]);
  const picks = uniqueMedia([featured?.heroes, trending?.items, latest?.items], 12);
  const hero = picks.slice(0, 8);
  const now = new Date();

  const jsonLd = [
    {
      "@context": "https://schema.org",
      "@type": "WebSite",
      name: SITE_NAME,
      url: SITE_URL,
      description: SITE_DESCRIPTION,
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

      <section className={styles.hero}>
        <div className={styles.heroText}>
          <p className={styles.kicker}>Prédications audio et vidéo · Côte d&apos;Ivoire</p>
          <h1 className={styles.heroTitle}>{SITE_TAGLINE}</h1>
          <p className={styles.heroLead}>
            Écoutez les messages de vos pasteurs, reprenez là où vous vous étiez arrêté, partagez-les sur WhatsApp et
            soutenez votre église. Sur votre téléphone comme sur ordinateur.
          </p>
          <div className={styles.heroCtas}>
            <Link href="/accueil" className="btn btn-primary btn-lg">
              <Icon name="play" size={18} /> Écouter sur le web
            </Link>
            <a href={PRO_URL} className="btn btn-soft btn-lg">
              Inscrire mon église
            </a>
          </div>
        </div>
        <div className={styles.heroArt} aria-hidden="true">
          {(hero.length > 0 ? hero : []).map((t, i) => (
            <div key={t.id} className={styles.heroTile}>
              <Thumb t={t} priority={i < 4} />
              {t.durationSec ? <span className={styles.heroDur}>{formatClock(t.durationSec)}</span> : null}
            </div>
          ))}
          {hero.length === 0
            ? ["La foi qui déplace les montagnes", "Marcher dans la paix", "La famille selon Dieu", "Un cœur reconnaissant"].map((title) => (
                <div key={title} className={styles.heroTile}>
                  <Cover title={title} ratio="wide" rounded={false} />
                </div>
              ))
            : null}
        </div>
      </section>

      {picks.length > 0 ? (
        <section className={styles.block} aria-labelledby="a-ecouter">
          <div className={styles.blockHead}>
            <h2 id="a-ecouter" className={styles.h2}>
              À écouter cette semaine
            </h2>
            <Link href="/tendances" className="section-link">
              Voir les tendances
            </Link>
          </div>
          <div className={styles.cardGrid}>
            {picks.slice(0, 8).map((t, i) => (
              <VideoCard key={t.id} teaching={t} priority={i < 2} now={now} />
            ))}
          </div>
        </section>
      ) : (
        <section className={styles.block}>
          <p className="notice">Les premières prédications arrivent très bientôt. Revenez nous voir !</p>
        </section>
      )}

      <section id="comment-ca-marche" className={styles.block} aria-labelledby="ccm">
        <h2 id="ccm" className={styles.h2}>
          Comment ça marche
        </h2>
        <div className={styles.twoCols}>
          <div className={styles.panel}>
            <p className={styles.panelKicker}>Pour les fidèles</p>
            <ol className={styles.steps}>
              {BELIEVER_STEPS.map((s) => (
                <li key={s.title}>
                  <span className={styles.stepIcon}>
                    <Icon name={s.icon} />
                  </span>
                  <span>
                    <strong>{s.title}</strong>
                    <span className="muted">{s.text}</span>
                  </span>
                </li>
              ))}
            </ol>
            <Link href="/accueil" className="btn btn-primary">
              Commencer à écouter
            </Link>
          </div>
          <div id="eglises" className={`${styles.panel} ${styles.panelDark}`}>
            <p className={styles.panelKicker}>Pour les églises</p>
            <ol className={styles.steps}>
              {CHURCH_STEPS.map((s) => (
                <li key={s.title}>
                  <span className={styles.stepIcon}>
                    <Icon name={s.icon} />
                  </span>
                  <span>
                    <strong>{s.title}</strong>
                    <span className={styles.panelMuted}>{s.text}</span>
                  </span>
                </li>
              ))}
            </ol>
            <a href={PRO_URL} className="btn btn-primary">
              Inscrire mon église
            </a>
          </div>
        </div>
      </section>

      {preachers && preachers.items.length > 0 ? (
        <section className={styles.block} aria-labelledby="pasteurs">
          <div className={styles.blockHead}>
            <h2 id="pasteurs" className={styles.h2}>
              Des pasteurs à découvrir
            </h2>
            <Link href="/explorer#pasteurs" className="section-link">
              Tous les pasteurs
            </Link>
          </div>
          <div className={styles.peopleGrid}>
            {preachers.items.map((p) => (
              <PreacherTile key={p.id} preacher={p} />
            ))}
          </div>
        </section>
      ) : null}

      {orgs && orgs.items.length > 0 ? (
        <section className={styles.block} aria-labelledby="eglises-verifiees">
          <div className={styles.blockHead}>
            <h2 id="eglises-verifiees" className={styles.h2}>
              Églises vérifiées
            </h2>
            <Link href="/explorer#eglises" className="section-link">
              Toutes les églises
            </Link>
          </div>
          <div className={styles.churchGrid}>
            {orgs.items.map((o) => (
              <ChurchTile key={o.id} org={o} />
            ))}
          </div>
        </section>
      ) : null}

      <section className={styles.block} aria-labelledby="semer">
        <div className={styles.seedBand}>
          <div>
            <p className={styles.panelKicker}>Semer</p>
            <h2 id="semer" className={styles.h2}>
              Soutenez votre église en quelques secondes
            </h2>
            <p className="muted">
              Orange Money, MTN MoMo, Moov Money, Wave ou carte bancaire. Paiement sécurisé par FineoPay ; la semence va
              directement à l&apos;église du message.
            </p>
          </div>
          <div className={styles.amounts} aria-hidden="true">
            {["500", "1 000", "2 000", "5 000"].map((a) => (
              <span key={a} className="chip">
                {a} FCFA
              </span>
            ))}
          </div>
        </div>
      </section>

      <section className={styles.block} aria-labelledby="appli">
        <div className={styles.appBand}>
          <div>
            <h2 id="appli" className={styles.h2}>
              Emportez vos prédications partout
            </h2>
            <p className={styles.panelMuted}>
              Téléchargez l&apos;application pour écouter hors connexion, en Wi-Fi uniquement si vous le souhaitez.
            </p>
          </div>
          <StoreButtons />
        </div>
      </section>

      <section id="faq" className={styles.block} aria-labelledby="faq-title">
        <h2 id="faq-title" className={styles.h2}>
          Questions fréquentes
        </h2>
        <div className={styles.faq}>
          {FAQ.map((f) => (
            <details key={f.q}>
              <summary>{f.q}</summary>
              <p className="muted">{f.a}</p>
            </details>
          ))}
        </div>
      </section>
    </>
  );
}
