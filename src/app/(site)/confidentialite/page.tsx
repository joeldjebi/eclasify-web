import type { Metadata } from "next";
import styles from "@/components/site/Site.module.css";

export const metadata: Metadata = { title: "Confidentialité", alternates: { canonical: "/confidentialite" } };

export default function Confidentialite() {
  return (
    <article className={styles.legal}>
      <h1>Politique de confidentialité</h1>
      <p className="notice">Cette page est en cours de rédaction. La version définitive sera publiée avant le lancement officiel.</p>
      <h2>Données collectées</h2>
      <p className="muted">
        Votre numéro de téléphone (connexion), votre nom et votre photo si vous les ajoutez, vos J&apos;aime, abonnements et
        positions de lecture (reprise sur vos appareils).
      </p>
      <h2>Mesure d&apos;audience</h2>
      <p className="muted">
        Pour compter les écoutes sans les gonfler, nous utilisons un identifiant d&apos;appareil anonyme. Les adresses IP et
        identifiants ne sont conservés que sous forme d&apos;empreinte chiffrée.
      </p>
      <h2>Cookies</h2>
      <p className="muted">Un seul cookie technique, protégé, garde votre session ouverte. Aucun cookie publicitaire.</p>
      <h2>Vos droits</h2>
      <p className="muted">Vous pouvez modifier ou supprimer vos informations et supprimer votre compte depuis votre profil.</p>
    </article>
  );
}
