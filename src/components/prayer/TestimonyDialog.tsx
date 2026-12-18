"use client";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { messageOf } from "@/lib/errors";
import { emptyTestimonyForm, TESTIMONY_MAX, THANKS_MAX, validateTestimony, type PrayerTestimony, type TestimonyForm } from "@/lib/prayer";
import { Dialog } from "../impact/Dialog";
import styles from "./Prayer.module.css";

/**
 * Fenêtre du témoignage d'exaucement. `optional` : texte vide permis (marquer exaucée sans témoignage) ;
 * `onSubmit` reçoit le formulaire, ou null si le fidèle n'a rien écrit.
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
  const [form, setForm] = useState<TestimonyForm>(() => emptyTestimonyForm(initial));
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const optional = mode === "answer";
  const patch = (next: Partial<TestimonyForm>) => setForm((f) => ({ ...f, ...next }));
  const title = mode === "answer" ? t("answeredDialog.title") : t(mode === "edit" ? "testimony.editTitle" : "testimony.dialogTitle");

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    const problem = validateTestimony(form, optional);
    if (problem) {
      setError(t(`testimony.errors.${problem}`));
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await onSubmit(optional && form.text.trim().length === 0 ? null : form);
    } catch (err) {
      setError(messageOf(err));
      setBusy(false);
    }
  };

  return (
    <Dialog label={title} onClose={onClose}>
      <form className={styles.form} onSubmit={submit} noValidate>
        <h2 className={styles.dialogHead}>{title}</h2>
        {mode === "answer" ? <p className={styles.hint}>{t("answeredDialog.lead")}</p> : null}
        <div className={styles.field}>
          <label className={styles.label} htmlFor="tem-texte">
            {t("testimony.text")}
          </label>
          <textarea id="tem-texte" className={styles.textarea} value={form.text} placeholder={t("testimony.textPlaceholder")} onChange={(e) => patch({ text: e.target.value })} />
          <span className={`${styles.counter} ${form.text.length > TESTIMONY_MAX ? styles.counterOver : ""}`}>{t("testimony.counter", { count: form.text.length, max: TESTIMONY_MAX })}</span>
        </div>
        <div className={styles.field}>
          <label className={styles.label} htmlFor="tem-merci">
            {t("testimony.thanks")}
          </label>
          <textarea id="tem-merci" className={styles.textarea} style={{ minHeight: 70 }} value={form.thanksNote} onChange={(e) => patch({ thanksNote: e.target.value })} />
          <span className={`${styles.counter} ${form.thanksNote.length > THANKS_MAX ? styles.counterOver : ""}`}>{t("testimony.counter", { count: form.thanksNote.length, max: THANKS_MAX })}</span>
        </div>
        <label className={styles.confirm}>
          <input type="checkbox" checked={form.anonymous} onChange={(e) => patch({ anonymous: e.target.checked })} />
          {t("testimony.anonymous")}
        </label>
        <label className={styles.confirm} style={{ alignItems: "flex-start" }}>
          <input type="checkbox" style={{ marginTop: 4 }} checked={form.publicConsent} onChange={(e) => patch({ publicConsent: e.target.checked })} />
          <span>{t("testimony.consent")}</span>
        </label>
        {error ? (
          <p className={styles.error} role="alert">
            {error}
          </p>
        ) : null}
        <div className={styles.actions}>
          <button type="submit" className="btn btn-primary" disabled={busy}>
            {busy ? t("testimony.saving") : mode === "answer" ? t("answeredDialog.submit") : t("testimony.save")}
          </button>
          <button type="button" className="btn btn-ghost" onClick={onClose}>
            {t("cancel")}
          </button>
        </div>
      </form>
    </Dialog>
  );
}
