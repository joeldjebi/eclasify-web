"use client";
import { useLocale, useTranslations } from "next-intl";
import { useCallback, useState } from "react";
import { formatDate } from "@/lib/format";
import { fetchPrayerLog } from "@/lib/client/prayer";
import type { PrayerLogItem } from "@/lib/prayer";
import styles from "./Prayer.module.css";

const ENDS = ["ANSWERED", "CLOSED", "REQUEST_DELETED", "EXPIRED", "WITHDRAWN", "SUSPENDED"];

/** « Historique des prières » d'une demande : repliable, chargé à l'ouverture, « Voir plus » par curseur `before`. */
export function PrayerHistory({ requestId }: { requestId: string }) {
  const t = useTranslations("Prayer.mine.intercessors.log");
  const te = useTranslations("Prayer.mine.intercessors.endReason");
  const locale = useLocale() === "en" ? "en" : "fr";
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<PrayerLogItem[]>([]);
  const [before, setBefore] = useState<string | null>(null);
  const [state, setState] = useState<"idle" | "loading" | "done" | "error">("idle");

  const load = useCallback(
    async (from: string | null) => {
      setState("loading");
      try {
        const page = await fetchPrayerLog(requestId, from);
        setItems((cur) => (from ? [...cur, ...page.items] : page.items));
        setBefore(page.nextBefore);
        setState("done");
      } catch {
        setState("error");
      }
    },
    [requestId],
  );

  const toggle = () => {
    const next = !open;
    setOpen(next);
    if (next && state === "idle") void load(null);
  };
  const when = (iso: string) => {
    const d = new Date(iso);
    return t("when", {
      date: formatDate(d, locale, { year: undefined, month: "short" }),
      time: d.toLocaleTimeString(locale, { hour: "2-digit", minute: "2-digit", hour12: false }),
    });
  };
  const line = (e: PrayerLogItem) => {
    const name = e.intercessor.displayName;
    if (e.type === "PRAYED") return e.slot ? t("PRAYED", { name, when: when(e.at), slot: e.slot.time }) : t("PRAYED_NOSLOT", { name, when: when(e.at) });
    if (e.type === "COMMITTED") return t("COMMITTED", { name, when: when(e.at) });
    return e.endReason && ENDS.includes(e.endReason)
      ? t("ENDED_REASON", { name, when: when(e.at), reason: te(e.endReason as "ANSWERED") })
      : t("ENDED", { name, when: when(e.at) });
  };

  return (
    <div className={styles.section}>
      <button type="button" className={styles.quiet} style={{ alignSelf: "flex-start" }} aria-expanded={open} onClick={toggle}>
        {t("title")}
      </button>
      {open ? (
        <>
          {state === "loading" && items.length === 0 ? <p className={styles.note}>{t("loading")}</p> : null}
          {state === "done" && items.length === 0 ? <p className={styles.note}>{t("empty")}</p> : null}
          {items.length > 0 ? (
            <ul className={styles.dayList} style={{ fontSize: 14 }}>
              {items.map((e) => (
                <li key={e.id}>{line(e)}</li>
              ))}
            </ul>
          ) : null}
          {state === "error" ? (
            <p className={styles.note} role="alert">
              {t("error")}{" "}
              <button type="button" className={styles.quiet} onClick={() => void load(items.length > 0 ? before : null)}>
                {t("retry")}
              </button>
            </p>
          ) : null}
          {before && state !== "error" ? (
            <button type="button" className="btn btn-soft btn-sm" style={{ alignSelf: "flex-start" }} disabled={state === "loading"} onClick={() => void load(before)}>
              {t("more")}
            </button>
          ) : null}
        </>
      ) : null}
    </div>
  );
}
