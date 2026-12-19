"use client";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { messageOf } from "@/lib/errors";
import { deleteTestimony, writeTestimony } from "@/lib/client/prayer";
import { toast } from "@/lib/client/toast";
import type { MyPrayer } from "@/lib/prayer";
import styles from "./Prayer.module.css";
import { PrayerTestimonyContent } from "./PrayerTestimonyContent";
import { TestimonyDialog } from "./TestimonyDialog";

/** Témoignage d'une demande exaucée : texte, statut de publication, modifier, supprimer ou « Écrire mon témoignage ». */
export function TestimonyBlock({ r, onChange }: { r: MyPrayer; onChange: (r: MyPrayer) => void }) {
  const t = useTranslations("Prayer.mine");
  const [open, setOpen] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const tm = r.testimony ?? null;
  const published = tm?.status === "APPROVED" && tm.publicConsent;
  const statusKey = !tm ? null : tm.hidden ? "HIDDEN" : (tm.status ?? "PRIVATE");

  return (
    <section className={styles.section} aria-label={t("testimony.title")}>
      <h2 className={styles.label}>{t("testimony.title")}</h2>
      {tm ? (
        <>
          <PrayerTestimonyContent text={tm.text} format={tm.format} media={tm.media} who={t("testimony.title")} />
          {tm.thanksNote ? <p className={styles.quote}>{t("testimony.thanksNote", { note: tm.thanksNote })}</p> : null}
          <p className={styles.note}>
            {statusKey ? t(`testimony.status.${statusKey}`) : ""}
            {tm.status === "REJECTED" && tm.rejectionReason ? ` · ${t("testimony.reason", { reason: tm.rejectionReason })}` : ""}
          </p>
          {confirming ? (
            <div className={styles.confirm} role="alertdialog" aria-label={t("testimony.confirmDelete")}>
              <span>{t("testimony.confirmDelete")}</span>
              <button
                type="button"
                className="btn btn-dark btn-sm"
                disabled={busy}
                onClick={async () => {
                  setBusy(true);
                  try {
                    await deleteTestimony(r.id);
                    onChange({ ...r, testimony: null });
                    toast(t("testimony.deleted"));
                  } catch (e) {
                    toast(messageOf(e));
                    setBusy(false);
                  }
                }}
              >
                {t("testimony.confirmYes")}
              </button>
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => setConfirming(false)}>
                {t("testimony.cancel")}
              </button>
            </div>
          ) : (
            <div className={styles.actions}>
              {!published ? (
                <button type="button" className="btn btn-soft btn-sm" onClick={() => setOpen(true)}>
                  {t("testimony.edit")}
                </button>
              ) : null}
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => setConfirming(true)}>
                {t("testimony.delete")}
              </button>
            </div>
          )}
        </>
      ) : (
        <div className={styles.actions}>
          <button type="button" className="btn btn-soft btn-sm" onClick={() => setOpen(true)}>
            {t("testimony.write")}
          </button>
        </div>
      )}
      {open ? (
        <TestimonyDialog
          mode={tm ? "edit" : "write"}
          initial={tm}
          onClose={() => setOpen(false)}
          onSubmit={async (form) => {
            if (!form) return;
            const saved = await writeTestimony(r.id, form, Boolean(tm));
            onChange({ ...r, testimony: saved });
            toast(t("testimony.saved"));
            setOpen(false);
          }}
        />
      ) : null}
    </section>
  );
}
