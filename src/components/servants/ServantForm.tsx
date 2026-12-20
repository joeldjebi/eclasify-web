"use client";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { messageOf } from "@/lib/errors";
import { useApi } from "@/lib/client/hooks";
import { applyServant, updateServant } from "@/lib/client/servants";
import { toast } from "@/lib/client/toast";
import {
  emptyServantForm,
  needsReview,
  SERVANT_BIO_MAX,
  SERVANT_CITY_MAX,
  SERVANT_LINK_KEYS,
  SERVANT_NAME_MAX,
  validateServant,
  type MyServant,
  type ServantForm as Form,
  type ServantType,
} from "@/lib/servants";
import styles from "../prayer/Prayer.module.css";

/** Demande (création, avec la déclaration sur l'honneur) ou modification du profil de serviteur. */
export function ServantForm({ profile, onSaved, onCancel }: { profile: MyServant | null; onSaved: (p: MyServant) => void; onCancel?: () => void }) {
  const t = useTranslations("Servants.form");
  const creating = !profile;
  const types = useApi<ServantType[]>("servant-types");
  const [form, setForm] = useState<Form>(() => emptyServantForm(profile));
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const patch = (next: Partial<Form>) => setForm((f) => ({ ...f, ...next }));
  const review = !!profile && needsReview(form, profile);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    const problem = validateServant(form, creating);
    if (problem) {
      setError(t(`errors.${problem}`));
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const saved = profile ? await updateServant(form, profile) : await applyServant(form);
      toast(t(creating ? "applied" : review ? "savedReview" : "saved"));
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
      <div className={styles.field}>
        <label className={styles.label} htmlFor="srv-type">
          {t("type")}
        </label>
        <select id="srv-type" className="input" value={form.typeId} onChange={(e) => patch({ typeId: e.target.value })}>
          <option value="">{t("typeChoose")}</option>
          {(types.data ?? []).map((ty) => (
            <option key={ty.id} value={ty.id}>
              {ty.name}
            </option>
          ))}
        </select>
      </div>
      <div className={styles.field}>
        <label className={styles.label} htmlFor="srv-nom">
          {t("displayName")}
        </label>
        <input id="srv-nom" className="input" value={form.displayName} maxLength={SERVANT_NAME_MAX + 20} onChange={(e) => patch({ displayName: e.target.value })} />
        <span className={styles.hint}>{t("displayNameHint")}</span>
      </div>
      {review ? (
        <p className={styles.note} role="status">
          {t("reviewWarning")}
        </p>
      ) : null}
      <div className={styles.field}>
        <label className={styles.label} htmlFor="srv-bio">
          {t("bio")}
        </label>
        <textarea id="srv-bio" className={styles.textarea} style={{ minHeight: 130 }} value={form.bio} placeholder={t("bioPlaceholder")} onChange={(e) => patch({ bio: e.target.value })} />
        <span className={`${styles.counter} ${form.bio.length > SERVANT_BIO_MAX ? styles.counterOver : ""}`}>{t("counter", { count: form.bio.length, max: SERVANT_BIO_MAX })}</span>
      </div>
      <div className={styles.field}>
        <label className={styles.label} htmlFor="srv-ville">
          {t("city")}
        </label>
        <input id="srv-ville" className="input" value={form.city} maxLength={SERVANT_CITY_MAX + 20} onChange={(e) => patch({ city: e.target.value })} />
      </div>
      <div className={styles.field}>
        <label className={styles.label} htmlFor="srv-photo">
          {t("photo")}
        </label>
        <input id="srv-photo" className="input" type="url" inputMode="url" placeholder="https://" value={form.photoUrl} onChange={(e) => patch({ photoUrl: e.target.value })} />
        <span className={styles.hint}>{t("photoHint")}</span>
      </div>
      <fieldset className={styles.field} style={{ border: 0, padding: 0, margin: 0 }}>
        <legend className={styles.label}>{t("links")}</legend>
        {SERVANT_LINK_KEYS.map((k) => (
          <div key={k} className={styles.field}>
            <label className={styles.hint} htmlFor={`srv-lien-${k}`}>
              {t(`link.${k}`)}
            </label>
            <input
              id={`srv-lien-${k}`}
              className="input"
              type="url"
              inputMode="url"
              placeholder="https://"
              value={form.links[k]}
              onChange={(e) => patch({ links: { ...form.links, [k]: e.target.value } })}
            />
          </div>
        ))}
        <span className={styles.hint}>{t("linksHint")}</span>
      </fieldset>
      {creating ? (
        <label className={styles.field} style={{ flexDirection: "row", alignItems: "flex-start", gap: 10 }}>
          <input type="checkbox" checked={form.noChurch} onChange={(e) => patch({ noChurch: e.target.checked })} style={{ marginTop: 4 }} />
          <span>{t("declaration")}</span>
        </label>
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
