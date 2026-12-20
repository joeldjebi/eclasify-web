"use client";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { uploadTestimonyMedia } from "@/lib/client/testimony";
import { messageOf } from "@/lib/errors";
import { CITY_MAX, emptyTestimonyForm, TESTIMONY_MAX, THANKS_MAX, validateTestimony, type PrayerTestimony, type TestimonyForm } from "@/lib/prayer";
import { TESTIMONY_FORMATS, type MediaFormat, type TestimonyFormat } from "@/lib/testimony";
import { Icon, type IconName } from "../Icon";
import { Dialog } from "../impact/Dialog";
import impactStyles from "../impact/Impact.module.css";
import { MediaRecorderPanel, type RecordedMedia } from "../impact/MediaRecorderPanel";
import styles from "./Prayer.module.css";

const FORMAT_ICON: Record<TestimonyFormat, IconName> = { TEXT: "edit", VOICE: "mic", VIDEO: "video" };

/**
 * Fenêtre du témoignage d'exaucement : écrit, note vocale ou vidéo. `onSubmit` reçoit le formulaire
 * (avec le fichier déjà envoyé pour la voix et la vidéo), ou null quand le fidèle choisit
 * explicitement « Marquer exaucée sans témoignage » (mode `answer`) : un champ vide n'est jamais
 * interprété comme un exaucement sans témoignage.
 */
export function TestimonyDialog({
  mode,
  initial,
  onClose,
  onSubmit,
}: {
  mode: "answer" | "write" | "edit";
  initial?: PrayerTestimony | null;
  onClose: () => void;
  onSubmit: (form: TestimonyForm | null) => Promise<void>;
}) {
  const t = useTranslations("Prayer.mine");
  const ti = useTranslations("Impact");
  const [form, setForm] = useState<TestimonyForm>(() => emptyTestimonyForm(initial));
  const [recorded, setRecorded] = useState<RecordedMedia | null>(null);
  const [consentMedia, setConsentMedia] = useState(false);
  // Fichier déjà reçu par le serveur : un nouvel essai n'envoie plus que le témoignage
  const [uploadedId, setUploadedId] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const isMedia = form.format !== "TEXT";
  // Modification : la voix ou la vidéo déjà envoyée est gardée tant qu'on n'en enregistre pas une autre
  const keepMedia = isMedia && !recorded && initial?.format === form.format && Boolean(initial?.media);
  const patch = (next: Partial<TestimonyForm>) => setForm((f) => ({ ...f, ...next }));
  const title = mode === "answer" ? t("answeredDialog.title") : t(mode === "edit" ? "testimony.editTitle" : "testimony.dialogTitle");

  const chooseFormat = (format: TestimonyFormat) => {
    if (format === form.format) return;
    // Voix ou visage : changer de format efface l'enregistrement et son consentement
    setRecorded(null);
    setConsentMedia(false);
    setUploadedId(null);
    setError(null);
    patch({ format });
  };
  const changeRecording = (v: RecordedMedia | null) => {
    setRecorded(v);
    setUploadedId(null);
    if (!v) setConsentMedia(false);
  };

  const submit = async (e: React.FormEvent | null, skip = false) => {
    e?.preventDefault();
    if (busy) return;
    if (!skip) {
      const problem = validateTestimony(form, false);
      if (problem) {
        setError(t(`testimony.errors.${problem}`));
        return;
      }
      if (isMedia && !keepMedia) {
        if (!recorded) return setError(ti("problemNoMedia"));
        if (!consentMedia) return setError(ti("problemConsent"));
      }
    }
    setBusy(true);
    setError(null);
    try {
      if (skip) return await onSubmit(null);
      let mediaId: string | undefined;
      if (isMedia && recorded) {
        mediaId = uploadedId ?? undefined;
        if (!mediaId) {
          setUploading(true);
          const up = await uploadTestimonyMedia(form.format as MediaFormat, recorded.blob, recorded.mime);
          mediaId = up.id;
          setUploadedId(up.id);
        }
      }
      await onSubmit({ ...form, mediaId, consentMedia });
    } catch (err) {
      setError(messageOf(err));
      setBusy(false);
    } finally {
      setUploading(false);
    }
  };

  return (
    <Dialog label={title} onClose={onClose}>
      <form className={styles.form} onSubmit={submit} noValidate>
        <h2 className={styles.dialogHead}>{title}</h2>
        {mode === "answer" ? <p className={styles.hint}>{t("answeredDialog.lead")}</p> : null}
        <div className={impactStyles.tabs} role="tablist" aria-label={ti("formatGroup")}>
          {TESTIMONY_FORMATS.map((f) => (
            <button key={f} type="button" role="tab" id={`tem-tab-${f}`} aria-selected={form.format === f} aria-controls="tem-panneau" className={impactStyles.tab} onClick={() => chooseFormat(f)} disabled={busy}>
              <Icon name={FORMAT_ICON[f]} size={16} /> {ti(`formats.${f}`)}
            </button>
          ))}
        </div>
        <div id="tem-panneau" role="tabpanel" aria-labelledby={`tem-tab-${form.format}`} style={{ display: "contents" }}>
          {isMedia ? (
            <>
              {keepMedia ? <p className={styles.hint}>{ti(`keptMedia${form.format as MediaFormat}`)}</p> : null}
              <MediaRecorderPanel key={form.format} format={form.format as MediaFormat} value={recorded} onChange={changeRecording} />
              {!keepMedia ? (
                <label className={styles.confirm} style={{ alignItems: "flex-start" }}>
                  <input type="checkbox" style={{ marginTop: 4 }} checked={consentMedia} onChange={(e) => setConsentMedia(e.target.checked)} data-testid="consent-media" />
                  <span>{t(`testimony.consent${form.format as MediaFormat}`)}</span>
                </label>
              ) : null}
              <p className={styles.hint} data-testid="no-anonymous">
                {ti("noAnonymous")}
              </p>
            </>
          ) : (
            <div className={styles.field}>
              <label className={styles.label} htmlFor="tem-texte">
                {t("testimony.text")}
              </label>
              <textarea id="tem-texte" className={styles.textarea} value={form.text} placeholder={t("testimony.textPlaceholder")} onChange={(e) => patch({ text: e.target.value })} />
              <span className={`${styles.counter} ${form.text.length > TESTIMONY_MAX ? styles.counterOver : ""}`}>{t("testimony.counter", { count: form.text.length, max: TESTIMONY_MAX })}</span>
            </div>
          )}
        </div>
        <div className={styles.field}>
          <label className={styles.label} htmlFor="tem-merci">
            {t("testimony.thanks")}
          </label>
          <textarea id="tem-merci" className={styles.textarea} style={{ minHeight: 70 }} value={form.thanksNote} onChange={(e) => patch({ thanksNote: e.target.value })} />
          <span className={`${styles.counter} ${form.thanksNote.length > THANKS_MAX ? styles.counterOver : ""}`}>{t("testimony.counter", { count: form.thanksNote.length, max: THANKS_MAX })}</span>
        </div>
        <div className={styles.field}>
          <label className={styles.label} htmlFor="tem-ville">
            {t("testimony.city")}
          </label>
          <input
            id="tem-ville"
            className="input"
            type="text"
            autoComplete="address-level2"
            maxLength={CITY_MAX}
            placeholder={t("testimony.cityPlaceholder")}
            aria-describedby="tem-ville-aide"
            value={form.city}
            onChange={(e) => patch({ city: e.target.value })}
          />
          <span id="tem-ville-aide" className={styles.hint}>
            {t("testimony.cityHelp")}
          </span>
        </div>
        {!isMedia ? (
          <label className={styles.confirm}>
            <input type="checkbox" checked={form.anonymous} onChange={(e) => patch({ anonymous: e.target.checked })} />
            {t("testimony.anonymous")}
          </label>
        ) : null}
        <label className={styles.confirm} style={{ alignItems: "flex-start" }}>
          <input type="checkbox" style={{ marginTop: 4 }} checked={form.publicConsent} onChange={(e) => patch({ publicConsent: e.target.checked })} />
          <span>{t("testimony.consent")}</span>
        </label>
        {uploading ? (
          <p className={styles.hint} role="status">
            {ti("uploading")}
          </p>
        ) : null}
        {error ? (
          <p className={styles.error} role="alert">
            {error}
          </p>
        ) : null}
        <div className={styles.actions}>
          <button type="submit" className="btn btn-primary" disabled={busy}>
            {busy ? t("testimony.saving") : mode === "answer" ? t("answeredDialog.submit") : t("testimony.save")}
          </button>
          {mode === "answer" ? (
            <button type="button" className="btn btn-ghost" disabled={busy} onClick={() => void submit(null, true)}>
              {t("answeredDialog.skip")}
            </button>
          ) : null}
          <button type="button" className="btn btn-ghost" onClick={onClose}>
            {t("cancel")}
          </button>
        </div>
      </form>
    </Dialog>
  );
}
