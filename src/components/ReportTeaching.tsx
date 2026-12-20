"use client";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { ApiError, messageOf } from "@/lib/errors";
import { reportTeaching } from "@/lib/client/teaching-report";
import { toast } from "@/lib/client/toast";
import { SERVANT_REASON_MAX, validReportReason } from "@/lib/servants";
import { useRequireAuth } from "./Engagement";
import { Icon } from "./Icon";
import styles from "./prayer/Prayer.module.css";

/** « Signaler ce message » : motif de 3 à 500 caractères ; 409 = déjà signalé. Connexion demandée au clic. */
export function ReportTeaching({ teachingId }: { teachingId: string }) {
  const t = useTranslations("TeachingReport");
  const requireAuth = useRequireAuth();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);

  if (sent) return <p className="muted">{t("sent")}</p>;

  const toggle = () => {
    if (!requireAuth(t("login"))) return;
    setOpen((v) => !v);
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!validReportReason(reason)) {
      setError(t("invalid"));
      return;
    }
    setSending(true);
    setError(null);
    try {
      await reportTeaching(teachingId, reason);
      setSent(true);
      setOpen(false);
      toast(t("thanks"));
    } catch (err) {
      if (err instanceof ApiError && err.status === 409) {
        setSent(true);
        setOpen(false);
        toast(t("already"));
      } else {
        setError(messageOf(err));
      }
    } finally {
      setSending(false);
    }
  };

  return (
    <div>
      <button type="button" className="btn btn-ghost btn-sm" aria-expanded={open} onClick={toggle}>
        <Icon name="flag" size={16} /> {t("button")}
      </button>
      {open ? (
        <form className={styles.form} onSubmit={submit} noValidate>
          <div className={styles.field}>
            <label className={styles.label} htmlFor="teaching-report">
              {t("reason")}
            </label>
            <textarea id="teaching-report" className={styles.textarea} style={{ minHeight: 90 }} value={reason} maxLength={SERVANT_REASON_MAX} onChange={(e) => setReason(e.target.value)} />
          </div>
          {error ? (
            <p className={styles.error} role="alert">
              {error}
            </p>
          ) : null}
          <div className={styles.actions}>
            <button type="submit" className="btn btn-primary btn-sm" disabled={sending}>
              {sending ? t("sending") : t("send")}
            </button>
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => setOpen(false)}>
              {t("cancel")}
            </button>
          </div>
        </form>
      ) : null}
    </div>
  );
}
