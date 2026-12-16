import styles from "./Site.module.css";

export interface LegalSection {
  title: string;
  paragraphs: string[];
  items?: string[];
}

/** Rend une liste de sections juridiques (titre, paragraphes, puces) issues des messages i18n. */
export function LegalSections({ sections }: { sections: LegalSection[] }) {
  return (
    <>
      {sections.map((s) => (
        <section key={s.title} className={styles.legalSection}>
          <h2>{s.title}</h2>
          {s.paragraphs.map((p) => (
            <p key={p} className="muted">
              {p}
            </p>
          ))}
          {s.items && (
            <ul className="muted">
              {s.items.map((i) => (
                <li key={i}>{i}</li>
              ))}
            </ul>
          )}
        </section>
      ))}
    </>
  );
}
