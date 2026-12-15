import { Icon } from "@/components/Icon";
import styles from "./Landing.module.css";

export interface FaqItem {
  q: string;
  a: string;
}

/** Questions fréquentes : accordéon natif (`details`/`summary`), utilisable au clavier sans script. */
export function Faq({ items }: { items: FaqItem[] }) {
  return (
    <div className={styles.faq}>
      {items.map((f) => (
        <details key={f.q} className={styles.faqItem}>
          <summary className={styles.faqQ}>
            <span>{f.q}</span>
            <Icon name="chevronDown" size={18} className={styles.faqChevron} />
          </summary>
          <p className={styles.faqA}>{f.a}</p>
        </details>
      ))}
    </div>
  );
}
