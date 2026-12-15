"use client";
import { useState } from "react";
import { fetchCharter, removeImpact, sendImpact } from "@/lib/client/impact";
import {
  charterFallback,
  draftProblem,
  IMPACT_REASONS,
  impactErrorMessage,
  MAX_REASONS,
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
import { useImpactT } from "./useImpactT";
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
  const t = useImpactT();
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

  const problem = draftProblem(draft, t);
  const len = draft.testimony.trim().length;

  const openCharter = async () => {
    const next = !charterOpen;
    setCharterOpen(next);
    if (!next || charter) return;
    try {
      const r = await fetchCharter();
      setCharter(r.text?.trim() || charterFallback(t));
    } catch {
      setCharter(charterFallback(t));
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
      setThanks(thanksMessage(r, t));
    } catch (err) {
      setNotice(impactErrorMessage(err, t));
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
      setNotice(impactErrorMessage(err, t));
    } finally {
      setBusy(false);
    }
  };

  if (thanks) {
    return (
      <Dialog label={t("thanksTitle")} onClose={onClose}>
        <div className={styles.thanks} role="status">
          <span className={styles.thanksIcon}>
            <Icon name="handHeart" size={32} />
          </span>
          <p className={styles.thanksTitle}>{t("thanksTitle")}</p>
          <p className={styles.thanksText}>{thanks}</p>
        </div>
        <div className={styles.actions}>
          <button type="button" className="btn btn-primary" onClick={onClose} data-autofocus="">
            {t("close")}
          </button>
        </div>
      </Dialog>
    );
  }

  return (
    <Dialog label={t("sheetTitle")} onClose={onClose}>
      <form onSubmit={submit} noValidate style={{ display: "contents" }}>
        <div className={styles.sheetHead}>
          <h2 className={styles.sheetTitle}>
            {t("sheetTitle")}
            <span className={styles.sheetSub} style={{ display: "block" }}>
              {t("sheetSub", { max: MAX_REASONS })}
            </span>
          </h2>
          <button type="button" className={styles.close} onClick={onClose} aria-label={t("close")}>
            <Icon name="close" size={16} strokeWidth={2.4} />
          </button>
        </div>

        <div className={styles.reasons} role="group" aria-label={t("reasonsGroup")}>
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
                {t(`reasons.${r}`)}
              </button>
            );
          })}
        </div>

        <div className={styles.field}>
          <label htmlFor="temoignage" className={styles.label}>
            {t("testimonyLabel")}
          </label>
          <textarea
            id="temoignage"
            className={styles.textarea}
            value={draft.testimony}
            maxLength={TESTIMONY_MAX}
            onChange={(e) => setDraft((d) => ({ ...d, testimony: e.target.value.slice(0, TESTIMONY_MAX) }))}
            placeholder={t("testimonyPlaceholder")}
            aria-describedby="temoignage-compteur"
          />
          <div className={styles.fieldFoot}>
            <span>{len > 0 && len < TESTIMONY_MIN ? t("atLeast", { min: TESTIMONY_MIN }) : t("reviewed")}</span>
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
            {t("anonymousSwitch")}
            <small>{t("anonymousHint")}</small>
          </span>
          <span className={styles.switch} aria-hidden="true" />
        </button>

        <div className={styles.charter}>
          {t("charterIntro")}{" "}
          <button type="button" className={styles.linkBtn} onClick={() => void openCharter()} aria-expanded={charterOpen} aria-controls="charte-temoignages">
            {charterOpen ? t("hideCharter") : t("readCharter")}
          </button>
          {charterOpen ? (
            <div id="charte-temoignages" className={styles.charterText}>
              {charter ?? t("charterLoading")}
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
              {t("removeMine")}
            </button>
          ) : null}
          <button type="submit" className="btn btn-primary" disabled={busy || draft.reasons.length === 0}>
            {busy ? t("sending") : t("send")}
          </button>
        </div>
      </form>
    </Dialog>
  );
}
