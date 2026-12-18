"use client";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { messageOf } from "@/lib/errors";
import { setPrayerNotifications } from "@/lib/client/prayer";
import { toast } from "@/lib/client/toast";
import type { MyPrayer } from "@/lib/prayer";
import styles from "./Prayer.module.css";

/** « Me notifier à chaque prière » : mise à jour optimiste, retour arrière et message si l'enregistrement échoue. */
export function NotifyToggle({ r, onChange }: { r: MyPrayer; onChange: (r: MyPrayer) => void }) {
  const t = useTranslations("Prayer.mine.intercessors.notify");
  const [value, setValue] = useState(r.notifyOnPrayer !== false);
  const [busy, setBusy] = useState(false);

  const flip = async (next: boolean) => {
    const previous = value;
    setValue(next);
    setBusy(true);
    try {
      onChange(await setPrayerNotifications(r.id, next));
    } catch (e) {
      setValue(previous);
      toast(messageOf(e) || t("error"));
    } finally {
      setBusy(false);
    }
  };

  return (
    <label className={styles.option} style={{ padding: 0, cursor: "pointer" }}>
      <input type="checkbox" role="switch" checked={value} disabled={busy} onChange={(e) => void flip(e.target.checked)} />
      <span className={styles.optionBody}>
        <span className={styles.optionTitle} style={{ fontSize: 15 }}>
          {t("label")}
        </span>
        <span className={styles.hint}>{t("hint")}</span>
      </span>
    </label>
  );
}
