"use client";
import { useState } from "react";
import { fetchCharter, removeImpact, sendImpact } from "@/lib/client/impact";
import {
  CHARTER_FALLBACK,
  draftProblem,
  IMPACT_REASONS,
  impactErrorMessage,
  MAX_REASONS,
  REASON_LABELS,
  TESTIMONY_MAX,
  TESTIMONY_MIN,
  thanksMessage,
  toggleReason,
  type ImpactDraft,
  type ImpactRemoved,
  type ImpactResult,
  type ImpactSummary,
} from "@/lib/impact";
import { Icon } from "../Icon";
import { Dialog } from "./Dialog";
import styles from "./Impact.module.css";

/**
 * Feuille « Qu'est-ce que ce message a fait pour vous ? » : 1 à 3 raisons, témoignage facultatif
 * (20 à 500 caractères), publication anonyme, rappel de la charte, puis remerciement.
 */
export function ImpactSheet({
  teachingId,
  mine,
  onClose,
  onSaved,
  onRemoved,
}: {
  teachingId: string;
  mine: ImpactSummary["mine"];
  onClose: () => void;
  onSaved: (r: ImpactResult, draft: ImpactDraft) => void;
  onRemoved: (r: ImpactRemoved) => void;
}) {
  const [draft, setDraft] = useState<ImpactDraft>({
    reasons: mine?.reasons ?? [],
    testimony: mine?.testimony?.text ?? "",
    anonymous: mine?.testimony?.anonymous ?? false,
  });
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [touched, setTouched] = useState(false);
  const [thanks, setThanks] = useState<string | null>(null);
  const [charter, setCharter] = useState<string | null>(null);
  const [charterOpen, setCharterOpen] = useState(false);

  const problem = draftProblem(draft);
  const len = draft.testimony.trim().length;

  const openCharter = async () => {
    const next = !charterOpen;
    setCharterOpen(next);
    if (!next || charter) return;
    try {
      const r = await fetchCharter();
      setCharter(r.text?.trim() || CHARTER_FALLBACK);
    } catch {
      setCharter(CHARTER_FALLBACK);
    }
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setTouched(true);
    if (problem || busy) return;
    setBusy(true);
    setNotice(null);
    try {
      const r = await sendImpact(teachingId, draft);
      onSaved(r, draft);
      setThanks(thanksMessage(r));
    } catch (err) {
      setNotice(impactErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    if (busy) return;
    setBusy(true);
    setNotice(null);
    try {
      const r = await removeImpact(teachingId);
      onRemoved(r);
      onClose();
    } catch (err) {
      setNotice(impactErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  if (thanks) {
    return (
      <Dialog label="Merci" onClose={onClose}>
        <div className={styles.thanks} role="status">
          <span className={styles.thanksIcon}>
            <Icon name="handHeart" size={32} />
          </span>
          <p className={styles.thanksTitle}>Merci !</p>
          <p className={styles.thanksText}>{thanks.replace(/^Merci ! /, "")}</p>
        </div>
        <div className={styles.actions}>
          <button type="button" className="btn btn-primary" onClick={onClose} data-autofocus="">
            Fermer
          </button>
        </div>
      </Dialog>
    );
  }

  return (
    <Dialog label="Qu'est-ce que ce message a fait pour vous ?" onClose={onClose}>
      <form onSubmit={submit} noValidate style={{ display: "contents" }}>
        <div className={styles.sheetHead}>
          <h2 className={styles.sheetTitle}>
            Qu&apos;est-ce que ce message a fait pour vous ?
            <span className={styles.sheetSub} style={{ display: "block" }}>
              Choisissez de 1 à {MAX_REASONS} réponses.
            </span>
          </h2>
          <button type="button" className={styles.close} onClick={onClose} aria-label="Fermer">
            <Icon name="close" size={16} strokeWidth={2.4} />
          </button>
        </div>

        <div className={styles.reasons} role="group" aria-label="Ce que ce message a fait pour vous">
          {IMPACT_REASONS.map((r, i) => {
            const on = draft.reasons.includes(r);
            return (
              <button
                key={r}
                type="button"
                className={styles.reason}
                aria-pressed={on}
                disabled={!on && draft.reasons.length >= MAX_REASONS}
                onClick={() => setDraft((d) => ({ ...d, reasons: toggleReason(d.reasons, r) }))}
                data-autofocus={i === 0 ? "" : undefined}
              >
                {on ? <Icon name="check" size={16} strokeWidth={2.4} /> : null}
                {REASON_LABELS[r]}
              </button>
            );
          })}
        </div>

        <div className={styles.field}>
          <label htmlFor="temoignage" className={styles.label}>
            Racontez en quelques mots (facultatif)
          </label>
          <textarea
            id="temoignage"
            className={styles.textarea}
            value={draft.testimony}
            maxLength={TESTIMONY_MAX}
            onChange={(e) => setDraft((d) => ({ ...d, testimony: e.target.value.slice(0, TESTIMONY_MAX) }))}
            placeholder="Ce que vous viviez, ce que ce message a changé…"
            aria-describedby="temoignage-compteur"
          />
          <div className={styles.fieldFoot}>
            <span>{len > 0 && len < TESTIMONY_MIN ? `Au moins ${TESTIMONY_MIN} caractères` : "Relu par l'église avant publication"}</span>
            <span id="temoignage-compteur" className={styles.count} aria-live="polite">
              {len} / {TESTIMONY_MAX}
            </span>
          </div>
        </div>

        <button
          type="button"
          role="switch"
          aria-checked={draft.anonymous}
          className={styles.switchRow}
          onClick={() => setDraft((d) => ({ ...d, anonymous: !d.anonymous }))}
        >
          <span className={styles.switchText}>
            Publier anonymement
            <small>Seul « Un fidèle » apparaîtra à la place de votre prénom.</small>
          </span>
          <span className={styles.switch} aria-hidden="true" />
        </button>

        <div className={styles.charter}>
          Restez bienveillant et discret sur la vie des autres : chaque témoignage est relu par l&apos;église.{" "}
          <button type="button" className={styles.linkBtn} onClick={() => void openCharter()} aria-expanded={charterOpen} aria-controls="charte-temoignages">
            {charterOpen ? "Masquer la charte" : "Lire la charte"}
          </button>
          {charterOpen ? (
            <div id="charte-temoignages" className={styles.charterText}>
              {charter ?? "Chargement de la charte…"}
            </div>
          ) : null}
        </div>

        {notice ? (
          <p className={styles.notice} role="status">
            {notice}
          </p>
        ) : touched && problem ? (
          <p className={styles.hint} role="status">
            {problem}
          </p>
        ) : null}

        <div className={styles.actions}>
          {mine ? (
            <button type="button" className={`btn btn-ghost ${styles.grow}`} onClick={() => void remove()} disabled={busy}>
              Retirer mon « m&apos;a aidé »
            </button>
          ) : null}
          <button type="submit" className="btn btn-primary" disabled={busy || draft.reasons.length === 0}>
            {busy ? "Envoi…" : "Envoyer"}
          </button>
        </div>
      </form>
    </Dialog>
  );
}
