"use client";
import { useLocale, useTranslations } from "next-intl";
import { useCallback, useEffect, useState } from "react";
import { messageOf } from "@/lib/errors";
import { formatDate } from "@/lib/format";
import { checkInCommitment, fetchCommitments, withdrawCommitment } from "@/lib/client/intercession";
import { toast } from "@/lib/client/toast";
import type { Commitment } from "@/lib/intercession";
import { EmptyState } from "../EmptyState";
import styles from "../prayer/Prayer.module.css";
import { CommitDialog } from "./CommitDialog";
import { useSlotText } from "./useSlotText";
import { PrayerTestimonyContent } from "../prayer/PrayerTestimonyContent";

function Card({ c, timezone, onChange, onRemoved }: { c: Commitment; timezone: string; onChange: (c: Commitment) => void; onRemoved: (id: string) => void }) {
  const t = useTranslations("Intercession.commitments");
  const locale = useLocale() === "en" ? "en" : "fr";
  const slotText = useSlotText();
  const [confirming, setConfirming] = useState(false);
  const [editing, setEditing] = useState(false);
  const [busy, setBusy] = useState(false);
  const active = c.status === "ACTIVE";
  const req = c.request;
  const att = c.attendance;
  const slots = c.todaySlots ?? [];
  const run = async (fn: () => Promise<void>) => {
    setBusy(true);
    try {
      await fn();
    } catch (e) {
      toast(messageOf(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <article className={styles.request} data-answered={req?.answered || undefined}>
      <div className={styles.badges}>
        <span className={`${styles.badge} ${active ? styles.badgeBlue : ""}`}>{t(`status.${c.status}`)}</span>
        {req?.answered ? <span className={`${styles.badge} ${styles.badgeGreen}`}>{t("answered")}</span> : null}
        {c.endReason && !active ? <span className={styles.badge}>{t(`endReason.${c.endReason}`)}</span> : null}
        {req?.need ? <span className={styles.badge}>{req.need.label}</span> : null}
        <span className="faint" style={{ fontSize: 13 }}>
          {t("until", { date: formatDate(c.endsAt, locale) })}
        </span>
      </div>
      {req?.answered ? <p className={styles.answeredBox}>{t("answeredText")}</p> : null}
      {req ? <p className={styles.postText}>{req.text}</p> : <p className={styles.postText} data-removed>{t("removed")}</p>}
      <p className={styles.progress}>{slotText({ mode: c.mode, days: c.days, times: c.times, timezone })}</p>
      {req?.answered && req.testimony ? (
        <div className={styles.section} data-testimony>
          <strong className={styles.label}>{t("testimony")}</strong>
          <PrayerTestimonyContent text={req.testimony.text} format={req.testimony.format} media={req.testimony.media} who={req.testimony.displayName} />
          {req.testimony.thanksNote ? (
            <p className={styles.quote}>
              <strong>{t("thanks")} : </strong>
              {req.testimony.thanksNote}
            </p>
          ) : null}
          <span className={styles.note}>{req.testimony.displayName}</span>
        </div>
      ) : null}
      {c.note ? <p className={styles.quote}>« {c.note} »</p> : null}
      <p className={styles.note}>
        {att && att.plannedSlots > 0
          ? t("attendance", { prayed: att.prayedSlots, planned: att.plannedSlots, rate: att.rate ?? "none", missed: att.missedSlots })
          : t("checkIns", { count: c.checkInsCount })}
      </p>
      {active && slots.length > 0 ? (
        <ul className={styles.dayList} aria-label={t("checkIn")}>
          {slots.map((s) => (
            <li key={s.time}>
              {s.state === "PRAYED" ? (
                <span className={`${styles.slot} ${styles.slotDone}`}>✓ {t("slotPrayed", { time: s.time })}</span>
              ) : s.open ? (
              <button
                type="button"
                className="btn btn-sm btn-primary"
                disabled={busy}
                onClick={() =>
                  run(async () => {
                    onChange(await checkInCommitment(c.id, s.time));
                    toast(t("checkedInDone"));
                  })
                }
              >
                {t("checkInAt", { time: s.time })}
              </button>
              ) : (
                <span className={`${styles.slot} ${s.state === "MISSED" ? styles.slotMissed : ""}`}>
                  {s.state === "MISSED" ? t("slotMissed", { time: s.time }) : t("slotUpcoming", { time: s.time })}
                </span>
              )}
            </li>
          ))}
        </ul>
      ) : null}
      {active ? (
        confirming ? (
          <div className={styles.confirm} role="alertdialog" aria-label={t("confirmWithdraw")}>
            <span>{t("confirmWithdraw")}</span>
            <button
              type="button"
              className="btn btn-dark btn-sm"
              disabled={busy}
              onClick={() =>
                run(async () => {
                  await withdrawCommitment(c.id);
                  onRemoved(c.id);
                  toast(t("withdrawn"));
                })
              }
            >
              {t("confirmYes")}
            </button>
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => setConfirming(false)}>
              {t("cancel")}
            </button>
          </div>
        ) : (
          <div className={styles.actions}>
            {slots.length === 0 ? (
            <button
              type="button"
              className="btn btn-primary btn-sm"
              disabled={busy || c.checkedInToday}
              onClick={() =>
                run(async () => {
                  onChange(await checkInCommitment(c.id));
                  toast(t("checkedInDone"));
                })
              }
            >
              {c.checkedInToday ? t("checkedIn") : t("checkIn")}
            </button>
            ) : null}
            <button type="button" className="btn btn-soft btn-sm" onClick={() => setEditing(true)}>
              {t("edit")}
            </button>
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => setConfirming(true)}>
              {t("withdraw")}
            </button>
          </div>
        )
      ) : null}
      {editing && req ? (
        <CommitDialog
          subject={req}
          commitment={c}
          timezone={timezone}
          onClose={() => setEditing(false)}
          onDone={(n) => {
            setEditing(false);
            onChange(n);
          }}
        />
      ) : null}
    </article>
  );
}

/** « Mes engagements » : en cours d'abord, puis terminés ; un sujet exaucé est mis en valeur. */
export function Commitments({ timezone, reloadKey }: { timezone: string; reloadKey: number }) {
  const t = useTranslations("Intercession.commitments");
  const [items, setItems] = useState<Commitment[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setItems((await fetchCommitments()).items);
    } catch (e) {
      setError(messageOf(e) || t("loadError"));
    } finally {
      setLoading(false);
    }
  }, [t]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- chargement initial / après un nouvel engagement
    void load();
  }, [load, reloadKey]);

  const change = (n: Commitment) => setItems((cur) => cur.map((x) => (x.id === n.id ? n : x)));
  const remove = (id: string) => setItems((cur) => cur.filter((x) => x.id !== id));
  const active = items.filter((c) => c.status === "ACTIVE");
  const ended = items.filter((c) => c.status !== "ACTIVE");

  if (error) {
    return (
      <p className={styles.error} role="alert">
        {error}
      </p>
    );
  }
  if (!loading && items.length === 0) {
    return (
      <EmptyState icon="handHeart" title={t("empty")}>
        <p className="muted">{t("emptyText")}</p>
      </EmptyState>
    );
  }
  return (
    <div className={styles.section} aria-busy={loading}>
      {active.length > 0 ? (
        <section className={styles.section} aria-label={t("active")}>
          <h2 className={styles.label}>{t("active")}</h2>
          <div className={styles.feed}>
            {active.map((c) => (
              <Card key={c.id} c={c} timezone={timezone} onChange={change} onRemoved={remove} />
            ))}
          </div>
        </section>
      ) : null}
      {ended.length > 0 ? (
        <section className={styles.section} aria-label={t("ended")}>
          <h2 className={styles.label}>{t("ended")}</h2>
          <div className={styles.feed}>
            {ended.map((c) => (
              <Card key={c.id} c={c} timezone={timezone} onChange={change} onRemoved={remove} />
            ))}
          </div>
        </section>
      ) : null}
    </div>
  );
}
