"use client";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { useRequireAuth } from "../Engagement";
import { Icon } from "../Icon";
import { ImpactSheet } from "./ImpactSheet";
import styles from "./Impact.module.css";

/**
 * « Témoigner » sur la page d'une série ou d'un podcast : débloqué dès qu'un épisode est écouté à
 * 80 % ; le témoignage est rattaché à la série et mentionne l'épisode.
 */
export function SeriesTestimony({ seriesId }: { seriesId: string }) {
  const tr = useTranslations("Impact");
  const requireAuth = useRequireAuth();
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        className={styles.testify}
        onClick={() => requireAuth(tr("login")) && setOpen(true)}
        aria-haspopup="dialog"
        aria-label={tr("testifyLabel")}
        data-testid="series-testify-button"
      >
        <Icon name="handHeart" size={18} /> <span>{tr("testify")}</span>
      </button>
      {open ? <ImpactSheet target={{ kind: "series", id: seriesId }} mine={null} onClose={() => setOpen(false)} onSaved={() => undefined} onRemoved={() => undefined} /> : null}
    </>
  );
}
