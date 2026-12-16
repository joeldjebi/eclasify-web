"use client";
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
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
import { TestimonyMediaView } from "./TestimonyMedia";
import { useImpactT } from "./useImpactT";
import styles from "./Impact.module.css";

/**
 * Motifs de signalement : l'API attend un texte libre (≤ 500 caractères), transmis à l'église ;
 * on envoie le libellé dans la langue du fidèle.
 */
const REPORT_REASONS = ["privacy", "hurtful", "spam", "other"] as const;

/** Carte citation d'un témoignage publié (sous la prédication) : texte, raisons, prénom, date, « Signaler ». */
export function TestimonyCard({ t, now }: { t: TestimonyPublic; now?: Date }) {
  const requireAuth = useRequireAuth();
  const ti = useImpactT();
  const tr = useTranslations("Testimonies");
  const locale = useLocale();
  const [reporting, setReporting] = useState(false);
  const [reported, setReported] = useState(false);
  const who = authorName(t, ti);
  const reasons = reasonsShort(t.reasons, ti);

  const report = async (reason: string) => {
    setReporting(false);
    try {
      await reportTestimony(t.id, reason);
      setReported(true);
      toast(tr("reportThanks"));
    } catch (e) {
      toast(impactErrorMessage(e, ti));
    }
  };

  return (
    <figure className={styles.quote}>
      {t.text ? (
        <>
          <span className={styles.quoteMark} aria-hidden="true">
            “
          </span>
          <blockquote className={styles.quoteText}>{t.text}</blockquote>
        </>
      ) : null}
      {t.media?.url ? (
        <div className={styles.quoteMedia}>
          <TestimonyMediaView media={t.media} who={who} />
        </div>
      ) : null}
      {t.series ? <p className={styles.quoteSeries}>{tr("seriesAbout", { title: t.series.title })}</p> : null}
      {reasons ? <p className={styles.quoteReasons}>{reasons}</p> : null}
      <figcaption className={styles.quoteFoot}>
        <strong>{who}</strong>
        <span aria-hidden="true">·</span>
        <time dateTime={t.createdAt}>{formatRelative(t.createdAt, now, locale)}</time>
        <span className={styles.quoteMenu}>
          {reported ? (
            <span className="faint">{tr("reported")}</span>
          ) : (
            <Popover label={tr("moreActions", { who })} up={false} button={<Icon name="more" size={18} strokeWidth={3} />}>
              {(close) => (
                <button
                  type="button"
                  className={styles.popItem}
                  role="menuitem"
                  onClick={() => {
                    close();
                    if (requireAuth(tr("reportLogin"))) setReporting(true);
                  }}
                >
                  <Icon name="flag" size={16} /> {tr("report")}
                </button>
              )}
            </Popover>
          )}
        </span>
      </figcaption>
      {reporting ? (
        <div className={styles.reportBox} role="group" aria-label={tr("reportGroup")}>
          <p className={styles.reportTitle}>{tr("reportTitle")}</p>
          {REPORT_REASONS.map((r) => (
            <button key={r} type="button" className="chip" onClick={() => void report(tr(`reportReasons.${r}`))}>
              {tr(`reportReasons.${r}`)}
            </button>
          ))}
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => setReporting(false)}>
            {tr("cancel")}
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
  const ti = useImpactT();
  const tr = useTranslations("Testimonies");
  const who = authorName(t, ti);
  const reasons = reasonsShort(t.reasons, ti);
  return (
    <article className={styles.feature}>
      <div className={styles.featureBody}>
        {t.media?.url ? (
          <>
            <div className={styles.quoteMedia}>
              <TestimonyMediaView media={t.media} who={who} />
            </div>
            {t.text ? <p className={styles.featureText}>{t.text}</p> : null}
            <Link href={`/t/${m.id}`} className={styles.quoteSeries} prefetch={false} aria-label={tr("featuredLabel", { who, text: tr(t.media.format === "VIDEO" ? "videoLabel" : "voiceLabel"), title: m.title })}>
              {tr(t.media.format === "VIDEO" ? "videoLabel" : "voiceLabel")} · {m.title}
            </Link>
          </>
        ) : (
          <>
            <span className={styles.quoteMark} aria-hidden="true">
              “
            </span>
            <p className={styles.featureText}>
              <Link href={`/t/${m.id}`} className={styles.featureLink} prefetch={false} aria-label={tr("featuredLabel", { who, text: t.text, title: m.title })}>
                {t.text}
              </Link>
            </p>
          </>
        )}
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
