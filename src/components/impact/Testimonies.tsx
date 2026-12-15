"use client";
import Link from "next/link";
import { useState } from "react";
import { formatRelative } from "@/lib/format";
import { authorName, impactErrorMessage, reasonsShort, type TestimonyPublic } from "@/lib/impact";
import { reportTestimony } from "@/lib/client/impact";
import { toast } from "@/lib/client/toast";
import { Cover } from "../Cover";
import { useRequireAuth } from "../Engagement";
import { Icon } from "../Icon";
import { PlayButton } from "../PlayButton";
import { Popover } from "../player/Menus";
import styles from "./Impact.module.css";

/** Motifs de signalement : l'API attend un texte libre (≤ 500 caractères), transmis à l'église. */
const REPORT_REASONS = [
  { code: "Révèle la vie privée de quelqu'un", label: "Révèle la vie privée de quelqu'un" },
  { code: "Propos blessants", label: "Propos blessants" },
  { code: "Publicité ou indésirable", label: "Publicité ou indésirable" },
  { code: "Autre raison", label: "Autre raison" },
];

/** Carte citation d'un témoignage publié (sous la prédication) : texte, raisons, prénom, date, « Signaler ». */
export function TestimonyCard({ t, now }: { t: TestimonyPublic; now?: Date }) {
  const requireAuth = useRequireAuth();
  const [reporting, setReporting] = useState(false);
  const [reported, setReported] = useState(false);
  const who = authorName(t);
  const reasons = reasonsShort(t.reasons);

  const report = async (reason: string) => {
    setReporting(false);
    try {
      await reportTestimony(t.id, reason);
      setReported(true);
      toast("Merci, l'église va relire ce témoignage.");
    } catch (e) {
      toast(impactErrorMessage(e));
    }
  };

  return (
    <figure className={styles.quote}>
      <span className={styles.quoteMark} aria-hidden="true">
        “
      </span>
      <blockquote className={styles.quoteText}>{t.text}</blockquote>
      {reasons ? <p className={styles.quoteReasons}>{reasons}</p> : null}
      <figcaption className={styles.quoteFoot}>
        <strong>{who}</strong>
        <span aria-hidden="true">·</span>
        <time dateTime={t.createdAt}>{formatRelative(t.createdAt, now)}</time>
        <span className={styles.quoteMenu}>
          {reported ? (
            <span className="faint">Signalé</span>
          ) : (
            <Popover label={`Plus d'actions pour le témoignage de ${who}`} up={false} button={<Icon name="more" size={18} strokeWidth={3} />}>
              {(close) => (
                <button
                  type="button"
                  className={styles.popItem}
                  role="menuitem"
                  onClick={() => {
                    close();
                    if (requireAuth("Connectez-vous pour signaler ce témoignage.")) setReporting(true);
                  }}
                >
                  <Icon name="flag" size={16} /> Signaler
                </button>
              )}
            </Popover>
          )}
        </span>
      </figcaption>
      {reporting ? (
        <div className={styles.reportBox} role="group" aria-label="Motif du signalement">
          <p className={styles.reportTitle}>Pourquoi signaler ce témoignage ?</p>
          {REPORT_REASONS.map((r) => (
            <button key={r.code} type="button" className="chip" onClick={() => void report(r.code)}>
              {r.label}
            </button>
          ))}
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => setReporting(false)}>
            Annuler
          </button>
        </div>
      ) : null}
    </figure>
  );
}

/**
 * Carte de l'accueil « Ce message a touché des vies » : citation en grand, raisons, prénom, puis la
 * prédication (pochette, titre, bouton lecture). Toute la carte mène à la prédication.
 */
export function FeaturedTestimonyCard({ t }: { t: TestimonyPublic }) {
  const m = t.teaching;
  const org = m.branch?.organization;
  const who = authorName(t);
  const reasons = reasonsShort(t.reasons);
  return (
    <article className={styles.feature}>
      <div className={styles.featureBody}>
        <span className={styles.quoteMark} aria-hidden="true">
          “
        </span>
        <p className={styles.featureText}>
          <Link href={`/t/${m.id}`} className={styles.featureLink} prefetch={false} aria-label={`Témoignage de ${who} : « ${t.text} ». Ouvrir le message ${m.title}`}>
            {t.text}
          </Link>
        </p>
        {reasons ? <p className={styles.quoteReasons}>{reasons}</p> : null}
        <p className={styles.featureWho}>
          <strong>{who}</strong>
        </p>
      </div>
      <div className={styles.featureTeaching}>
        <span className={styles.featureCover}>
          <Cover src={m.coverUrl ?? m.coverWideUrl} title={m.title} />
        </span>
        <span className={styles.featureMeta}>
          <span className={styles.featureTitle}>{m.title}</span>
          <span className={styles.featureBy}>{[m.preacher?.name, org?.acronym ?? org?.name].filter(Boolean).join(" · ")}</span>
        </span>
        {m.mediaKind ? <PlayButton teaching={m} className={styles.featurePlay} size={18} /> : null}
      </div>
    </article>
  );
}
