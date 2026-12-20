/* eslint-disable @next/next/no-img-element -- aperçu local du selfie (blob), pas d'optimisation utile */
"use client";
import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { messageOf } from "@/lib/errors";
import { submitServantKyc } from "@/lib/client/servants";
import { toast } from "@/lib/client/toast";
import { validateKyc, type Kyc, type KycForm as Form } from "@/lib/offering";
import styles from "../prayer/Prayer.module.css";

const ID_TYPES = ["CNI", "PASSPORT", "DRIVER_LICENSE", "OTHER"] as const;

/** Identité du serviteur : nom et prénoms, pièce, selfie, envoyés en multipart (même contrat que les intercesseurs). */
export function ServantKyc({ onDone }: { onDone: (k: Kyc) => void }) {
  const t = useTranslations("Servants.kyc");
  const tk = useTranslations("Intercession.wallet.kyc");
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
      setError(tk(`errors.${problem}`));
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const k = await submitServantKyc(form);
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
        <label className={styles.label} htmlFor="srvk-nom">
          {tk("fullName")}
        </label>
        <input id="srvk-nom" className="input" autoComplete="name" value={form.fullName} onChange={(e) => patch({ fullName: e.target.value })} />
      </div>
      <div className={styles.field}>
        <label className={styles.label} htmlFor="srvk-type">
          {tk("idType")}
        </label>
        <select id="srvk-type" className="input" value={form.idType} onChange={(e) => patch({ idType: e.target.value })}>
          {ID_TYPES.map((k) => (
            <option key={k} value={k}>
              {tk(`types.${k}`)}
            </option>
          ))}
        </select>
      </div>
      <div className={styles.field}>
        <label className={styles.label} htmlFor="srvk-numero">
          {tk("idNumber")}
        </label>
        <input id="srvk-numero" className="input" autoComplete="off" value={form.idNumber} onChange={(e) => patch({ idNumber: e.target.value })} />
      </div>
      <div className={styles.field}>
        <label className={styles.label} htmlFor="srvk-selfie">
          {tk("selfie")}
        </label>
        <input id="srvk-selfie" type="file" accept="image/jpeg,image/png,image/webp" capture="user" onChange={(e) => patch({ selfie: e.target.files?.[0] ?? null })} />
        <span className={styles.hint}>{tk("selfieHint")}</span>
        {preview ? <img src={preview} alt={tk("selfiePreview")} style={{ width: 120, height: 120, objectFit: "cover", borderRadius: 12 }} /> : null}
      </div>
      {error ? (
        <p className={styles.error} role="alert">
          {error}
        </p>
      ) : null}
      <div className={styles.actions}>
        <button type="submit" className="btn btn-primary" disabled={busy}>
          {busy ? tk("sending") : tk("submit")}
        </button>
      </div>
    </form>
  );
}
