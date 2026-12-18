/* eslint-disable @next/next/no-img-element -- aperçu local du selfie (blob), pas d'optimisation utile */
"use client";
import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { messageOf } from "@/lib/errors";
import { submitKyc } from "@/lib/client/offering";
import { toast } from "@/lib/client/toast";
import { validateKyc, type Kyc, type KycForm as Form } from "@/lib/offering";
import styles from "../prayer/Prayer.module.css";

const ID_TYPES = ["CNI", "PASSPORT", "DRIVER_LICENSE", "OTHER"] as const;

/** Vérification d'identité : nom et prénoms, pièce, selfie (caméra frontale), envoyés en multipart. */
export function KycForm({ onDone, onCancel }: { onDone: (k: Kyc) => void; onCancel: () => void }) {
  const t = useTranslations("Intercession.wallet.kyc");
  const [form, setForm] = useState<Form>({ fullName: "", idType: "CNI", idNumber: "", selfie: null });
  const [preview, setPreview] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const patch = (next: Partial<Form>) => setForm((f) => ({ ...f, ...next }));

  useEffect(() => {
    if (!form.selfie || typeof URL.createObjectURL !== "function") return;
    const url = URL.createObjectURL(form.selfie);
    // eslint-disable-next-line react-hooks/set-state-in-effect -- aperçu local du fichier choisi
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [form.selfie]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    const problem = validateKyc(form);
    if (problem) {
      setError(t(`errors.${problem}`));
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const k = await submitKyc(form);
      toast(t("sent"));
      onDone(k);
    } catch (err) {
      setError(messageOf(err));
      setBusy(false);
    }
  };

  return (
    <form className={styles.form} onSubmit={submit} noValidate>
      <h3 className={styles.dialogHead}>{t("title")}</h3>
      <p className={styles.hint}>{t("privacy")}</p>
      <div className={styles.field}>
        <label className={styles.label} htmlFor="kyc-nom">
          {t("fullName")}
        </label>
        <input id="kyc-nom" className="input" autoComplete="name" value={form.fullName} onChange={(e) => patch({ fullName: e.target.value })} />
      </div>
      <div className={styles.field}>
        <label className={styles.label} htmlFor="kyc-type">
          {t("idType")}
        </label>
        <select id="kyc-type" className="input" value={form.idType} onChange={(e) => patch({ idType: e.target.value })}>
          {ID_TYPES.map((k) => (
            <option key={k} value={k}>
              {t(`types.${k}`)}
            </option>
          ))}
        </select>
      </div>
      <div className={styles.field}>
        <label className={styles.label} htmlFor="kyc-numero">
          {t("idNumber")}
        </label>
        <input id="kyc-numero" className="input" autoComplete="off" value={form.idNumber} onChange={(e) => patch({ idNumber: e.target.value })} />
      </div>
      <div className={styles.field}>
        <label className={styles.label} htmlFor="kyc-selfie">
          {t("selfie")}
        </label>
        <input id="kyc-selfie" type="file" accept="image/jpeg,image/png,image/webp" capture="user" onChange={(e) => patch({ selfie: e.target.files?.[0] ?? null })} />
        <span className={styles.hint}>{t("selfieHint")}</span>
        {preview ? <img src={preview} alt={t("selfiePreview")} style={{ width: 120, height: 120, objectFit: "cover", borderRadius: 12 }} /> : null}
      </div>
      {error ? (
        <p className={styles.error} role="alert">
          {error}
        </p>
      ) : null}
      <div className={styles.actions}>
        <button type="submit" className="btn btn-primary" disabled={busy}>
          {busy ? t("sending") : t("submit")}
        </button>
        <button type="button" className="btn btn-ghost" onClick={onCancel}>
          {t("cancel")}
        </button>
      </div>
    </form>
  );
}
