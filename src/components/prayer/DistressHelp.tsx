import { useTranslations } from "next-intl";
import { telHref, type HelpLine } from "@/lib/prayer";
import { Icon } from "../Icon";
import styles from "./Prayer.module.css";

/**
 * Message d'aide affiché avec douceur quand la demande évoque une grande détresse (`distress`).
 * Les numéros viennent du pays (saisis par le Super Admin) : aucun numéro n'est jamais inventé ;
 * sans numéro, on conseille d'appeler les urgences locales ou une personne de confiance.
 */
export function DistressHelp({ lines }: { lines: HelpLine[] }) {
  const t = useTranslations("Distress");
  return (
    <section className={styles.distress} role="note" aria-labelledby="distress-title">
      <h2 id="distress-title" className={styles.distressTitle}>
        {t("title")}
      </h2>
      <p>{t("text")}</p>
      {lines.length > 0 ? (
        <>
          <p className="muted">{t("lines")}</p>
          <div className={styles.lines}>
            {lines.map((l) => (
              <a key={`${l.label}-${l.phone}`} href={telHref(l.phone)} className="btn btn-soft">
                <Icon name="phone" size={18} /> {t("call", { label: l.label, phone: l.phone })}
              </a>
            ))}
          </div>
        </>
      ) : (
        <p className="muted">{t("none")}</p>
      )}
    </section>
  );
}
