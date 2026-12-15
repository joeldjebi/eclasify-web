"use client";
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { useCallback, useEffect, useState } from "react";
import { messageOf } from "@/lib/errors";
import { formatDate } from "@/lib/format";
import { useSession } from "@/lib/client/hooks";
import { closePrayer, deletePrayer, fetchMyPrayers, markPrayerAnswered } from "@/lib/client/prayer";
import { toast } from "@/lib/client/toast";
import type { MyPrayer } from "@/lib/prayer";
import { EmptyState } from "../EmptyState";
import styles from "./Prayer.module.css";

function Request({ r, onChange, onDeleted }: { r: MyPrayer; onChange: (r: MyPrayer) => void; onDeleted: (id: string) => void }) {
  const t = useTranslations("Prayer.mine");
  const locale = useLocale() === "en" ? "en" : "fr";
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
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
  const wall = r.wallPost;
  const wallStatus = wall ? (wall.hidden ? "HIDDEN" : wall.status) : null;
  const finished = r.status === "ANSWERED" || r.status === "CLOSED";

  return (
    <article className={styles.request}>
      <div className={styles.badges}>
        <span className={`${styles.badge} ${r.status === "ANSWERED" ? styles.badgeGreen : r.status === "PRAYED" ? styles.badgeBlue : ""}`}>{t(`status.${r.status}`)}</span>
        <span className={styles.badge}>{r.organization.name}</span>
        {r.need ? <span className={styles.badge}>{r.need.label}</span> : null}
        <span className="faint" style={{ fontSize: 13 }}>
          {formatDate(r.createdAt, locale)}
        </span>
      </div>
      <p className={styles.postText}>{r.text}</p>
      <p className={styles.progress}>
        {t("prayedTimes", { count: r.prayedCount })}
        {r.lastPrayedAt ? ` · ${t("lastPrayed", { date: formatDate(r.lastPrayedAt, locale) })}` : ""}
      </p>
      <div className={styles.badges}>
        <span className={styles.note}>{t(r.visibility === "PRAYER_TEAM" ? "visibilityTeam" : "visibilityPastor")}</span>
        {r.anonymous ? <span className={styles.note}>· {t("anonymous")}</span> : null}
        {r.contactMe && r.contactChannel ? <span className={styles.note}>· {t("contact", { channel: t(r.contactChannel === "CALL" ? "call" : "whatsapp") })}</span> : null}
      </div>
      {wall && wallStatus ? (
        <p className={styles.note}>
          {t("wall", { status: t(`wallStatus.${wallStatus}`) })}
          {wall.rejectionReason ? ` · ${t("reason", { reason: wall.rejectionReason })}` : ""}
        </p>
      ) : null}
      {confirming ? (
        <div className={styles.confirm} role="alertdialog" aria-label={t("confirmDelete")}>
          <span>{t("confirmDelete")}</span>
          <button
            type="button"
            className="btn btn-dark btn-sm"
            disabled={busy}
            onClick={() =>
              run(async () => {
                await deletePrayer(r.id);
                onDeleted(r.id);
                toast(t("deleted"));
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
          {r.status !== "ANSWERED" ? (
            <button
              type="button"
              className="btn btn-soft btn-sm"
              disabled={busy}
              onClick={() =>
                run(async () => {
                  onChange(await markPrayerAnswered(r.id));
                  toast(t("answeredThanks"));
                })
              }
            >
              {t("markAnswered")}
            </button>
          ) : null}
          {!finished ? (
            <button
              type="button"
              className="btn btn-ghost btn-sm"
              disabled={busy}
              onClick={() =>
                run(async () => {
                  onChange(await closePrayer(r.id));
                  toast(t("closedDone"));
                })
              }
            >
              {t("close")}
            </button>
          ) : null}
          <button type="button" className="btn btn-ghost btn-sm" onClick={() => setConfirming(true)}>
            {t("delete")}
          </button>
        </div>
      )}
    </article>
  );
}

/** « Mes demandes de prière » : suivi, dernière prière, nombre de prières, suppression à tout moment. */
export function MyPrayers() {
  const t = useTranslations("Prayer.mine");
  const session = useSession();
  const [items, setItems] = useState<MyPrayer[]>([]);
  const [cursor, setCursor] = useState<string | null>(null);
  const [more, setMore] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  const load = useCallback(async (from: string | null) => {
    setLoading(true);
    setError(false);
    try {
      const page = await fetchMyPrayers(from);
      setItems((cur) => (from ? [...cur, ...page.items] : page.items));
      setCursor(page.nextCursor);
      setMore(Boolean(page.nextCursor));
    } catch {
      setError(true);
    } finally {
      setLoading(false);
    }
  }, []);

  const status = session.status;
  useEffect(() => {
    if (status !== "authenticated") return;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- chargement initial de la liste
    void load(null);
  }, [status, load]);

  if (status === "unknown") return <div className={`${styles.wrap} ${styles.wide}`} aria-busy="true" />;
  if (status === "guest") {
    return (
      <div className={`${styles.wrap} ${styles.wide}`}>
        <EmptyState icon="user" title={t("guestTitle")}>
          <Link href="/connexion?next=/profil/prieres" className="btn btn-primary">
            {t("signIn")}
          </Link>
        </EmptyState>
      </div>
    );
  }
  return (
    <div className={`${styles.wrap} ${styles.wide}`}>
      <header className={styles.head}>
        <h1 className={styles.title}>{t("title")}</h1>
        <p className={styles.lead}>{t("lead")}</p>
      </header>
      <div className={styles.actions}>
        <Link href="/priere" className="btn btn-primary">
          {t("new")}
        </Link>
      </div>
      {error ? (
        <p className={styles.error} role="alert">
          {t("loadError")}
        </p>
      ) : null}
      {!loading && !error && items.length === 0 ? (
        <EmptyState icon="handHeart" title={t("empty")}>
          <p className="muted">{t("emptyText")}</p>
        </EmptyState>
      ) : (
        <div className={styles.feed} aria-busy={loading}>
          {items.map((r) => (
            <Request key={r.id} r={r} onChange={(n) => setItems((cur) => cur.map((x) => (x.id === n.id ? n : x)))} onDeleted={(id) => setItems((cur) => cur.filter((x) => x.id !== id))} />
          ))}
          {more ? (
            <button type="button" className="btn btn-soft" style={{ alignSelf: "center" }} disabled={loading} onClick={() => void load(cursor)}>
              {t("more")}
            </button>
          ) : null}
        </div>
      )}
      <p className="faint" style={{ fontSize: 13 }}>
        {t("retention")}
      </p>
    </div>
  );
}
