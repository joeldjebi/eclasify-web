import { APP_STORE_URL, PLAY_STORE_URL } from "@/lib/config";
import { Icon } from "./Icon";
import styles from "./StoreButtons.module.css";

/** Boutons des stores (adresse dans les variables d'environnement ; sinon « Bientôt »). */
export function StoreButtons() {
  const stores = [
    { href: APP_STORE_URL, icon: "apple" as const, small: "Télécharger sur", big: "l'App Store" },
    { href: PLAY_STORE_URL, icon: "android" as const, small: "Disponible sur", big: "Google Play" },
  ];
  return (
    <div className={styles.row}>
      {stores.map((s) =>
        s.href ? (
          <a key={s.big} href={s.href} className={styles.store} rel="noopener">
            <Icon name={s.icon} size={26} />
            <span>
              <small>{s.small}</small>
              <strong>{s.big}</strong>
            </span>
          </a>
        ) : (
          <span key={s.big} className={`${styles.store} ${styles.soon}`} aria-label={`${s.big} : bientôt disponible`}>
            <Icon name={s.icon} size={26} />
            <span>
              <small>Bientôt sur</small>
              <strong>{s.big}</strong>
            </span>
          </span>
        ),
      )}
    </div>
  );
}
