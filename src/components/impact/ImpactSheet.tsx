"use client";
import { useEffect, useState } from "react";
import { fetchCharter, removeImpact } from "@/lib/client/impact";
import { ApiError } from "@/lib/errors";
import { eligibilityOf, sendTestimony, uploadTestimonyMedia, type TestimonyTarget } from "@/lib/client/testimony";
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
  impactPayload,
  type ImpactResult,
  type ImpactSummary,
} from "@/lib/impact";
import { canBeAnonymous, remainingPercent, TESTIMONY_FORMATS, type Eligibility, type MediaFormat, type TestimonyFormat } from "@/lib/testimony";
import { Icon, type IconName } from "../Icon";
import { Dialog } from "./Dialog";
import { MediaRecorderPanel, type RecordedMedia } from "./MediaRecorderPanel";
import { useImpactT } from "./useImpactT";
import styles from "./Impact.module.css";

const FORMAT_ICON: Record<TestimonyFormat, IconName> = { TEXT: "edit", VOICE: "mic", VIDEO: "video" };

/**
 * Feuille « Qu'est-ce que ce message a fait pour vous ? » : 1 à 3 raisons, puis un témoignage
 * facultatif en texte (20 à 500 caractères, anonyme possible), en note vocale (2 min) ou en vidéo
 * verticale (90 s), avec consentement et sans anonymat pour ces deux derniers. Le témoignage est
 * débloqué à 80 % d'écoute réelle (ou « J'étais présent au culte »), puis remerciement.
 */
export function ImpactSheet({
  target,
  initialFormat = "TEXT",
  mine,
  onClose,
  onSaved,
  onRemoved,
}: {
  target: TestimonyTarget;
  initialFormat?: TestimonyFormat;
  mine: ImpactSummary["mine"];
  onClose: () => void;
  onSaved: (r: ImpactResult, draft: ImpactDraft) => void;
  onRemoved: (r: ImpactRemoved) => void;
}) {
  const t = useImpactT();
  const teachingId = target.id;
  const existing = mine?.testimony ?? null;
  const existingMedia = existing && existing.format && existing.format !== "TEXT" ? existing : null;
  const [format, setFormat] = useState<TestimonyFormat>(existingMedia?.format ?? (existing ? "TEXT" : initialFormat));
  const [draft, setDraft] = useState<ImpactDraft>({
    reasons: mine?.reasons ?? [],
    testimony: existingMedia ? "" : (existing?.text ?? ""),
    anonymous: existing?.anonymous ?? false,
  });
  const [recorded, setRecorded] = useState<RecordedMedia | null>(null);
  const [consent, setConsent] = useState(false);
  const [attended, setAttended] = useState(false);
  const [elig, setElig] = useState<Eligibility | null | undefined>(existing ? null : undefined);
  const [phase, setPhase] = useState<"idle" | "uploading">("idle");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [touched, setTouched] = useState(false);
  const [thanks, setThanks] = useState<string | null>(null);
  const [charter, setCharter] = useState<string | null>(null);
  const [charterOpen, setCharterOpen] = useState(false);

  // Droit de témoigner : 80 % réellement écoutés (vérifié par l'API) ; un témoignage déjà envoyé reste modifiable
  useEffect(() => {
    if (existing) return;
    const ctrl = new AbortController();
    eligibilityOf(target, ctrl.signal)
      .then(setElig)
      .catch((e) => {
        if ((e as Error)?.name !== "AbortError") setElig(null); // l'API tranchera à l'envoi
      });
    return () => ctrl.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [target.kind, target.id]);

  /** Changer de format efface l'enregistrement et le consentement (ils concernent la voix OU le visage). */
  const chooseFormat = (f: TestimonyFormat) => {
    if (f === format) return;
    setRecorded(null);
    setConsent(false);
    setFormat(f);
  };

  const locked = !existing && !!elig && !elig.eligible && !attended;
  const isMedia = format !== "TEXT";
  const keepMedia = !!existingMedia && format === existingMedia.format && !recorded;
  const textDraft: ImpactDraft = { ...draft, testimony: isMedia ? "" : draft.testimony };
  const problem = locked
    ? null
    : isMedia
      ? keepMedia
        ? null
        : !recorded
          ? t("problemNoMedia")
          : !consent
            ? t("problemConsent")
            : null
      : draftProblem(textDraft, t);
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
      let sent: ImpactDraft;
      if (locked) {
        // Pas encore le droit de témoigner : seule la réaction « m'a aidé » est envoyée
        sent = { reasons: draft.reasons, testimony: "", anonymous: false };
      } else if (isMedia && recorded) {
        setPhase("uploading");
        const up = await uploadTestimonyMedia(format as MediaFormat, recorded.blob, recorded.mime);
        sent = { reasons: draft.reasons, testimony: "", anonymous: false, format, mediaId: up.id, consent, attended };
      } else if (isMedia) {
        sent = { reasons: draft.reasons, testimony: "", anonymous: false, format, keepMedia: true };
      } else {
        sent = { ...draft, format: "TEXT", attended };
      }
      const r = await sendTestimony(target, impactPayload(sent));
      onSaved(r, sent);
      setThanks(r.testimony && sent.mediaId ? t("thanksWithMedia") : thanksMessage(r, t));
    } catch (err) {
      // 403 sans être de l'équipe : le seuil de 80 % ; l'API l'explique dans la langue de la requête
      setNotice(err instanceof ApiError && err.status === 403 && elig && elig.reason !== "STAFF" ? err.message : impactErrorMessage(err, t));
    } finally {
      setPhase("idle");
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

        {elig === undefined ? (
          <p className={styles.hint} role="status">
            {t("checking")}
          </p>
        ) : null}

        {locked || (elig && !elig.eligible && attended && !existing) ? (
          <div className={styles.locked} data-testid="testimony-locked">
            {elig && elig.reason === "STAFF" ? (
              <p className={styles.lockedBody}>{t("lockedStaff")}</p>
            ) : attended ? (
              <p className={styles.attendedNote} role="status">
                {t("attendedNote")}{" "}
                <button type="button" className={styles.linkBtn} onClick={() => setAttended(false)}>
                  {t("attendedUndo")}
                </button>
              </p>
            ) : elig ? (
              <>
                <p className={styles.lockedTitle}>{t("lockedTitle", { percent: remainingPercent(elig) })}</p>
                <div className={styles.meter} role="progressbar" aria-label={t("attendedMeter", { listened: elig.listenedPercent })} aria-valuemin={0} aria-valuemax={100} aria-valuenow={elig.listenedPercent}>
                  <div className={styles.meterFill} style={{ width: `${elig.listenedPercent}%` }} />
                </div>
                <p className={styles.lockedBody}>{t("lockedBody", { listened: elig.listenedPercent })}</p>
                {elig.canClaimAttendance ? (
                  <button type="button" className={styles.linkBtn} style={{ alignSelf: "flex-start" }} onClick={() => setAttended(true)}>
                    {t("attendedLink")}
                  </button>
                ) : null}
              </>
            ) : null}
          </div>
        ) : null}

        {!locked && elig !== undefined ? (
          <>
            {target.kind === "series" && elig?.episode ? <p className={styles.hint}>{t("seriesMention", { title: elig.episode.title })}</p> : null}
            <div className={styles.tabs} role="tablist" aria-label={t("formatGroup")}>
              {TESTIMONY_FORMATS.map((f) => (
                <button key={f} type="button" role="tab" id={`tab-${f}`} aria-selected={format === f} aria-controls="temoignage-panneau" className={styles.tab} onClick={() => chooseFormat(f)}>
                  <Icon name={FORMAT_ICON[f]} size={16} /> {t(`formats.${f}`)}
                </button>
              ))}
            </div>

            <div id="temoignage-panneau" role="tabpanel" aria-labelledby={`tab-${format}`} style={{ display: "contents" }}>
              {isMedia ? (
                <>
                  {keepMedia && existingMedia ? <p className={styles.hint}>{t(`keptMedia${existingMedia.format as MediaFormat}`)}</p> : null}
                  <MediaRecorderPanel key={format} format={format as MediaFormat} value={recorded} onChange={setRecorded} />
                  <label className={styles.consent}>
                    <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} />
                    <span>{t(`consent${format as MediaFormat}`)}</span>
                  </label>
                  <p className={styles.hint} data-testid="no-anonymous">
                    {t("noAnonymous")}
                  </p>
                </>
              ) : (
                <>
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

                  {canBeAnonymous(format) ? (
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
                  ) : null}
                </>
              )}
            </div>
          </>
        ) : null}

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
            {phase === "uploading" ? t("uploading") : busy ? t("sending") : t("send")}
          </button>
        </div>
      </form>
    </Dialog>
  );
}
