import Link from "next/link";
import { PRO_URL } from "@/lib/config";
import { Logotype } from "../Logo";
import styles from "./Site.module.css";

export function SiteFooter() {
  return (
    <footer className={styles.footer}>
      <div className={styles.footerInner}>
        <div className={styles.footerBrand}>
          <Logotype height={28} />
          <p className="muted">Les prédications de vos églises, partout avec vous.</p>
        </div>
        <nav aria-label="Écouter">
          <p className={styles.footerTitle}>Écouter</p>
          <Link href="/accueil">Accueil</Link>
          <Link href="/explorer">Explorer</Link>
          <Link href="/tendances">Tendances</Link>
        </nav>
        <nav aria-label="Églises">
          <p className={styles.footerTitle}>Églises</p>
          <a href={PRO_URL}>Inscrire mon église</a>
          <a href={PRO_URL}>Espace des églises</a>
        </nav>
        <nav aria-label="Informations légales">
          <p className={styles.footerTitle}>Informations</p>
          <Link href="/cgu">Conditions d&apos;utilisation</Link>
          <Link href="/confidentialite">Confidentialité</Link>
        </nav>
      </div>
      <p className={styles.copy}>© {new Date().getFullYear()} Eclesify · Fait avec soin en Côte d&apos;Ivoire</p>
    </footer>
  );
}
