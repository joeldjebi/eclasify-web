/* eslint-disable @next/next/no-img-element -- photo https libre de l’intercesseur, hors domaines configurés */
"use client";
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { useState } from "react";
import { messageOf } from "@/lib/errors";
import { describeNextSlot } from "@/lib/prayer";
import { formatAmount, formatDate, formatRelative, initials } from "@/lib/format";
import { REASON_MAX, REASON_MIN } from "@/lib/intercession";
import { reportIntercessor } from "@/lib/client/intercession";
import { fetchMyPrayer } from "@/lib/client/prayer";
import { toast } from "@/lib/client/toast";
import type { Attendance, PrayerIntercessor } from "@/lib/prayer";
import { useSlotText } from "../intercession/useSlotText";
import { PrayerHistory } from "./PrayerHistory";
import styles from "./Prayer.module.css";

/** « Prochaine prière : aujourd'hui à 21:00 », en heure du navigateur. */
function NextSlot({ iso }: { iso: string }) {
  const t = useTranslations("Prayer.mine.intercessors.next");
  const locale = useLocale() === "en" ? "en" : "fr";
  const [now] = useState(() => new Date());
  const n = describeNextSlot(iso, now);
  if (!n) return null;
  return <p className={styles.progress}>{t(n.kind, { time: n.time, date: formatDate(n.date, locale, { year: undefined, month: "short" }) })}</p>;
}

function Row({ i, requestId }: { i: PrayerIntercessor; requestId: string }) {
  const t = useTranslations("Prayer.mine.intercessors");
  const locale = useLocale() === "en" ? "en" : "fr";
  const slotText = useSlotText(true);
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [days, setDays] = useState<Attendance["days"] | null>(null);
  const [showDays, setShowDays] = useState(false);
  const [daysError, setDaysError] = useState(false);
  const att = i.attendance;

  const toggleDays = async () => {
    if (showDays) return setShowDays(false);
    setShowDays(true);
    if (days || i.attendance?.days) return;
    try {
      const full = await fetchMyPrayer(requestId);
      setDays(full.intercessors.find((x) => x.id === i.id)?.attendance?.days ?? []);
    } catch {
      setDaysError(true);
    }
  };
  const dayList = days ?? att?.days ?? null;

  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    const text = reason.trim();
    if (text.length < REASON_MIN || text.length > REASON_MAX) {
      setError(t("reasonInvalid"));
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await reportIntercessor(i.id, text);
      setDone(true);
      setOpen(false);
      toast(t("reported"));
    } catch (err) {
      setError(messageOf(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <li className={`${styles.pray} ${i.inactive ? styles.prayInactive : ""}`} data-inactive={i.inactive || undefined}>
      <span className={styles.avatar} aria-hidden="true">
        {i.photoUrl ? <img src={i.photoUrl} alt="" loading="lazy" decoding="async" width={44} height={44} /> : initials(i.displayName)}
      </span>
      <div className={styles.prayBody}>
        <div className={styles.badges}>
          <Link href={`/intercesseurs/${i.id}`} aria-label={t("profile", { name: i.displayName })} style={{ fontWeight: 700 }}>
            {i.displayName}
          </Link>
          <span className={`${styles.badge} ${i.status === "ACTIVE" && !i.inactive ? styles.badgeBlue : ""}`}>{t(`status.${i.status}`)}</span>
          {i.endReason && i.status !== "ACTIVE" ? <span className={styles.badge}>{t(`endReason.${i.endReason}`)}</span> : null}
        </div>
        {i.organizationName ? <span className={styles.note}>{t("church", { church: i.organizationName })}</span> : null}
        <p className={styles.progress}>{slotText({ mode: i.mode, days: i.days, times: i.times, timezone: i.timezone })}</p>
        {i.status === "ACTIVE" && !i.inactive && i.nextSlotAt ? <NextSlot iso={i.nextSlotAt} /> : null}
        {i.note ? <p className={styles.quote}>{t("note", { note: i.note })}</p> : null}
        {att && att.plannedSlots > 0 ? (
          <p className={styles.note}>{t("attendance", { prayed: att.prayedSlots, planned: att.plannedSlots, rate: att.rate ?? "none", missed: att.missedSlots })}</p>
        ) : (
          <p className={styles.note}>{t("checkIns", { count: i.checkIns })}</p>
        )}
        {i.lastCheckInAt ? <p className={styles.note}>{formatRelative(i.lastCheckInAt, new Date(), locale)}</p> : null}
        {att && att.plannedSlots > 0 ? (
          <>
            <button type="button" className={styles.quiet} style={{ alignSelf: "flex-start" }} aria-expanded={showDays} onClick={() => void toggleDays()}>
              {t(showDays ? "hideDetail" : "showDetail")}
            </button>
            {showDays ? (
              daysError ? (
                <p className={styles.note}>{t("detailError")}</p>
              ) : (
                <ul className={styles.dayList}>
                  {(dayList ?? []).map((d) => (
                    <li key={d.date}>
                      <strong>{formatDate(d.date, locale)}</strong>
                      {d.slots.map((s) => (
                        <span key={s.time} className={`${styles.slot} ${s.state === "PRAYED" ? styles.slotDone : s.state === "MISSED" ? styles.slotMissed : ""}`}>
                          {s.state === "PRAYED" ? "✓ " : ""}
                          {s.time} · {t(`slotState.${s.state}`)}
                        </span>
                      ))}
                    </li>
                  ))}
                </ul>
              )
            ) : null}
          </>
        ) : null}
        {i.inactive ? <p className={styles.note}>{t("inactive")}</p> : null}
        {i.offeredTotal ? <p className={styles.note}>{t("offeredTotal", { amount: formatAmount(i.offeredTotal, "FCFA", locale) })}</p> : null}
        {i.canOffer ? (
          <Link href={`/offrande/${requestId}/${i.id}`} className="btn btn-soft btn-sm" style={{ alignSelf: "flex-start" }}>
            {t("offer")}
          </Link>
        ) : null}
        {done ? (
          <p className={styles.note}>{t("reported")}</p>
        ) : open ? (
          <form className={styles.sub} style={{ padding: 0 }} onSubmit={send}>
            <label className={styles.label} htmlFor={`signal-${i.id}`}>
              {t("reportTitle", { name: i.displayName })}
            </label>
            <textarea
              id={`signal-${i.id}`}
              aria-label={t("reasonLabel")}
              className={styles.textarea}
              style={{ minHeight: 80 }}
              value={reason}
              maxLength={REASON_MAX + 50}
              onChange={(e) => setReason(e.target.value)}
            />
            <span className={styles.hint}>{t("reasonHint")}</span>
            {error ? (
              <p className={styles.error} role="alert">
                {error}
              </p>
            ) : null}
            <div className={styles.actions}>
              <button type="submit" className="btn btn-dark btn-sm" disabled={busy}>
                {t("send")}
              </button>
            </div>
          </form>
        ) : (
          <button type="button" className={styles.quiet} style={{ alignSelf: "flex-start" }} aria-label={`${t("report")} ${i.displayName}`} onClick={() => setOpen(true)}>
            {t("report")}
          </button>
        )}
      </div>
    </li>
  );
}

/** « Ils prient pour vous » : les intercesseurs engagés sur une demande, photo, créneaux, mot et pointages. */
export function IntercessorsOfRequest({ items, requestId, needsTestimony = false }: { items: PrayerIntercessor[]; requestId: string; needsTestimony?: boolean }) {
  const t = useTranslations("Prayer.mine.intercessors");
  return (
    <section className={styles.section} aria-label={t("title")}>
      <h2 className={styles.label}>{t("title")}</h2>
      {needsTestimony && items.length > 0 ? <p className={styles.note}>{t("needsTestimony")}</p> : null}
      {items.length === 0 ? (
        <p className={styles.note}>{t("empty")}</p>
      ) : (
        <ul className={styles.prayList}>
          {items.map((i) => (
            <Row key={`${i.id}-${i.createdAt}`} i={i} requestId={requestId} />
          ))}
        </ul>
      )}
      {items.length > 0 ? <PrayerHistory requestId={requestId} /> : null}
    </section>
  );
}
