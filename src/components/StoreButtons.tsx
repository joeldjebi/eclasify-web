import { useTranslations } from "next-intl";
import { APP_STORE_URL, PLAY_STORE_URL } from "@/lib/config";
import { Icon } from "./Icon";
import styles from "./StoreButtons.module.css";

/** Boutons des stores (adresse dans les variables d'environnement ; sinon « Bientôt »). */
export function StoreButtons() {
  const t = useTranslations("StoreButtons");
  const stores = [
    { href: APP_STORE_URL, icon: "apple" as const, small: t("appStoreSmall"), big: t("appStore") },
    { href: PLAY_STORE_URL, icon: "android" as const, small: t("playSmall"), big: t("play") },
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
          <span key={s.big} className={`${styles.store} ${styles.soon}`} aria-label={t("soonLabel", { store: s.big })}>
            <Icon name={s.icon} size={26} />
            <span>
              <small>{t("soonSmall")}</small>
              <strong>{s.big}</strong>
            </span>
          </span>
        ),
      )}
    </div>
  );
}
