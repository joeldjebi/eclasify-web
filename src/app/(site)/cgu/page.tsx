import type { Metadata } from "next";
import styles from "@/components/site/Site.module.css";

export const metadata: Metadata = { title: "Conditions d'utilisation", alternates: { canonical: "/cgu" } };

export default function Cgu() {
  return (
    <article className={styles.legal}>
      <h1>Conditions générales d&apos;utilisation</h1>
      <p className="notice">Cette page est en cours de rédaction. La version définitive sera publiée avant le lancement officiel.</p>
      <h2>Objet</h2>
      <p className="muted">
        Eclesify permet aux fidèles d&apos;écouter et de regarder les prédications publiées par des églises vérifiées, et de
        les soutenir par des semences.
      </p>
      <h2>Compte</h2>
      <p className="muted">La connexion se fait avec votre numéro de téléphone et un code reçu par SMS. Vous pouvez supprimer votre compte à tout moment depuis votre profil.</p>
      <h2>Contenus</h2>
      <p className="muted">Les messages restent la propriété des églises qui les publient. Les commentaires doivent rester respectueux ; ils peuvent être signalés et modérés.</p>
      <h2>Semences</h2>
      <p className="muted">Les paiements sont traités par notre partenaire FineoPay. Les semences sont versées à l&apos;église bénéficiaire.</p>
    </article>
  );
}
