"use client";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { messageOf } from "@/lib/errors";
import { useApi } from "@/lib/client/hooks";
import { applyIntercessor, updateIntercessor } from "@/lib/client/intercession";
import { toast } from "@/lib/client/toast";
import { BIO_MAX, emptyProfileForm, NAME_MAX, validateProfile, type IntercessorProfile, type ProfileForm as Form } from "@/lib/intercession";
import type { PrayerChurch } from "@/lib/prayer";
import styles from "../prayer/Prayer.module.css";

/** Candidature (création) ou modification du profil (bio et photo seulement). */
export function ProfileForm({ profile, onSaved, onCancel }: { profile: IntercessorProfile | null; onSaved: (p: IntercessorProfile) => void; onCancel?: () => void }) {
  const t = useTranslations("Intercession.form");
  const creating = !profile;
  const churches = useApi<{ items: PrayerChurch[] }>(creating ? "me/prayer-requests/churches" : null);
  const [form, setForm] = useState<Form>(() => emptyProfileForm(profile));
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const patch = (next: Partial<Form>) => setForm((f) => ({ ...f, ...next }));

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    const problem = validateProfile(form, creating);
    if (problem) {
      setError(t(`errors.${problem}`));
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const saved = creating ? await applyIntercessor(form) : await updateIntercessor(form);
      toast(t(creating ? "applied" : "saved"));
      onSaved(saved);
    } catch (err) {
      setError(messageOf(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <form className={styles.form} onSubmit={submit} noValidate>
      <h2 className={styles.dialogHead}>{t(creating ? "applyTitle" : "editTitle")}</h2>
      {creating ? (
        <div className={styles.field}>
          <label className={styles.label} htmlFor="int-nom">
            {t("displayName")}
          </label>
          <input id="int-nom" className="input" value={form.displayName} maxLength={NAME_MAX + 20} onChange={(e) => patch({ displayName: e.target.value })} />
          <span className={styles.hint}>{t("displayNameHint")}</span>
        </div>
      ) : null}
      <div className={styles.field}>
        <label className={styles.label} htmlFor="int-bio">
          {t("bio")}
        </label>
        <textarea id="int-bio" className={styles.textarea} style={{ minHeight: 110 }} value={form.bio} placeholder={t("bioPlaceholder")} onChange={(e) => patch({ bio: e.target.value })} />
        <span className={`${styles.counter} ${form.bio.length > BIO_MAX ? styles.counterOver : ""}`}>{t("counter", { count: form.bio.length, max: BIO_MAX })}</span>
      </div>
      <div className={styles.field}>
        <label className={styles.label} htmlFor="int-photo">
          {t("photo")}
        </label>
        <input id="int-photo" className="input" type="url" inputMode="url" placeholder="https://" value={form.photoUrl} onChange={(e) => patch({ photoUrl: e.target.value })} />
        <span className={styles.hint}>{t("photoHint")}</span>
      </div>
      {creating && (churches.data?.items.length ?? 0) > 0 ? (
        <div className={styles.field}>
          <label className={styles.label} htmlFor="int-eglise">
            {t("church")}
          </label>
          <select id="int-eglise" className="input" value={form.organizationId} onChange={(e) => patch({ organizationId: e.target.value })}>
            <option value="">{t("noChurch")}</option>
            {churches.data?.items.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </div>
      ) : null}
      {error ? (
        <p className={styles.error} role="alert">
          {error}
        </p>
      ) : null}
      <div className={styles.actions}>
        <button type="submit" className="btn btn-primary" disabled={busy}>
          {busy ? t("sending") : t(creating ? "submitApply" : "submitEdit")}
        </button>
        {onCancel ? (
          <button type="button" className="btn btn-ghost" onClick={onCancel}>
            {t("cancel")}
          </button>
        ) : null}
      </div>
    </form>
  );
}
