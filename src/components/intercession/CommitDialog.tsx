"use client";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { messageOf } from "@/lib/errors";
import { commitToSubject, updateCommitment } from "@/lib/client/intercession";
import { toast } from "@/lib/client/toast";
import { DAYS_MAX, emptyCommitForm, NOTE_MAX, TIMES_MAX, validateCommit, type CommitForm, type Commitment } from "@/lib/intercession";
import { Dialog } from "../impact/Dialog";
import styles from "../prayer/Prayer.module.css";
import { useZoneText } from "./useSlotText";

/** « Je vais prier » (création, sur un sujet) ou modification d'un engagement existant. */
export function CommitDialog({
  subject,
  commitment,
  timezone,
  onClose,
  onDone,
}: {
  subject: { id: string; text: string };
  commitment?: Commitment;
  timezone: string;
  onClose: () => void;
  onDone: (c: Commitment) => void;
}) {
  const t = useTranslations("Intercession.commit");
  const zoneText = useZoneText();
  const editing = Boolean(commitment);
  const [form, setForm] = useState<CommitForm>(() => emptyCommitForm(commitment));
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const patch = (next: Partial<CommitForm>) => setForm((f) => ({ ...f, ...next }));
  const setTime = (idx: number, value: string) => patch({ times: form.times.map((x, i) => (i === idx ? value : x)) });

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    const problem = validateCommit(form);
    if (problem) {
      setError(t(`errors.${problem}`));
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const saved = commitment ? await updateCommitment(commitment.id, form) : await commitToSubject(subject.id, form);
      toast(t(editing ? "updated" : "done"));
      onDone(saved);
    } catch (err) {
      setError(messageOf(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog label={t(editing ? "editTitle" : "title")} onClose={onClose}>
      <form className={styles.form} onSubmit={submit} noValidate>
        <h2 className={styles.dialogHead}>{t(editing ? "editTitle" : "title")}</h2>
        <p className={styles.subjectQuote}>{t("subject", { text: subject.text.length > 140 ? `${subject.text.slice(0, 139)}…` : subject.text })}</p>

        <fieldset className={styles.field} style={{ border: 0, padding: 0, margin: 0 }}>
          <legend className={styles.label}>{t("mode")}</legend>
          <div className="segmented" role="radiogroup" aria-label={t("mode")}>
            {(["ONCE", "DAILY"] as const).map((m) => (
              <button key={m} type="button" role="radio" className="chip" aria-checked={form.mode === m} onClick={() => patch({ mode: m })}>
                {t(m === "ONCE" ? "once" : "daily")}
              </button>
            ))}
          </div>
        </fieldset>

        {form.mode === "DAILY" ? (
          <div className={styles.field}>
            <label className={styles.label} htmlFor="eng-jours">
              {t("days")}
            </label>
            <input
              id="eng-jours"
              className="input"
              type="number"
              min={1}
              max={DAYS_MAX}
              inputMode="numeric"
              value={Number.isNaN(form.days) ? "" : form.days}
              onChange={(e) => patch({ days: e.target.value === "" ? Number.NaN : Number(e.target.value) })}
            />
          </div>
        ) : null}

        <fieldset className={styles.field} style={{ border: 0, padding: 0, margin: 0 }}>
          <legend className={styles.label}>{t("times")}</legend>
          {form.times.map((time, idx) => (
            <div key={idx} className={styles.timeRow}>
              <input className="input" type="time" aria-label={t("time", { n: idx + 1 })} value={time} onChange={(e) => setTime(idx, e.target.value)} />
              {form.times.length > 1 ? (
                <button type="button" className="btn btn-ghost btn-sm" aria-label={t("removeTime", { n: idx + 1 })} onClick={() => patch({ times: form.times.filter((_, i) => i !== idx) })}>
                  ×
                </button>
              ) : null}
            </div>
          ))}
          {form.times.length < TIMES_MAX ? (
            <button type="button" className="btn btn-soft btn-sm" style={{ alignSelf: "flex-start" }} onClick={() => patch({ times: [...form.times, ""] })}>
              {t("addTime")}
            </button>
          ) : null}
          <span className={styles.hint}>{t("timeZone", { zone: zoneText(timezone) })}</span>
        </fieldset>

        <div className={styles.field}>
          <label className={styles.label} htmlFor="eng-mot">
            {t("note")}
          </label>
          <textarea id="eng-mot" className={styles.textarea} style={{ minHeight: 80 }} value={form.note} placeholder={t("notePlaceholder")} onChange={(e) => patch({ note: e.target.value })} />
          <span className={`${styles.counter} ${form.note.length > NOTE_MAX ? styles.counterOver : ""}`}>{t("counter", { count: form.note.length, max: NOTE_MAX })}</span>
        </div>

        {error ? (
          <p className={styles.error} role="alert">
            {error}
          </p>
        ) : null}
        <div className={styles.actions}>
          <button type="submit" className="btn btn-primary" disabled={busy}>
            {busy ? t("sending") : t(editing ? "save" : "submit")}
          </button>
          <button type="button" className="btn btn-ghost" onClick={onClose}>
            {t("cancel")}
          </button>
        </div>
      </form>
    </Dialog>
  );
}
