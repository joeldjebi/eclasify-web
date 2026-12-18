"use client";
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { useCallback, useEffect, useState } from "react";
import { ApiError, messageOf } from "@/lib/errors";
import { formatDate } from "@/lib/format";
import { useSession } from "@/lib/client/hooks";
import { closePrayer, deletePrayer, fetchMyPrayers, markPrayerAnswered } from "@/lib/client/prayer";
import { toast } from "@/lib/client/toast";
import type { MyPrayer } from "@/lib/prayer";
import { EmptyState } from "../EmptyState";
import { IntercessorsOfRequest } from "./IntercessorsOfRequest";
import { NotifyToggle } from "./NotifyToggle";
import { TestimonyBlock } from "./TestimonyBlock";
import { TestimonyDialog } from "./TestimonyDialog";
import styles from "./Prayer.module.css";

function Request({ r, onChange, onDeleted, onBlocked }: { r: MyPrayer; onChange: (r: MyPrayer) => void; onDeleted: (id: string) => void; onBlocked: (until: string) => void }) {
  const t = useTranslations("Prayer.mine");
  const locale = useLocale() === "en" ? "en" : "fr";
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [answering, setAnswering] = useState(false);
  const [warning, setWarning] = useState<string | null>(null);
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
        {r.organization ? <span className={styles.badge}>{r.organization.name}</span> : null}
        {r.need ? <span className={styles.badge}>{r.need.label}</span> : null}
        <span className="faint" style={{ fontSize: 13 }}>
          {formatDate(r.createdAt, locale)}
        </span>
      </div>
      <p className={styles.postText}>{r.text}</p>
      <p className={styles.progress}>
        {r.toIntercessors && (r.committedCount ?? 0) > 0 && r.maxIntercessors ? t("intercessorsCount", { count: r.committedCount ?? 0, max: r.maxIntercessors }) : t("prayedTimes", { count: r.prayedCount })}
        {r.lastPrayedAt ? ` · ${t("lastPrayed", { date: formatDate(r.lastPrayedAt, locale) })}` : ""}
      </p>
      <p className={styles.note}>
        {r.organization && r.toIntercessors
          ? t("recipient.both", { church: r.organization.name })
          : r.organization
            ? t("recipient.church", { church: r.organization.name })
            : t("recipient.intercessors")}
      </p>
      <div className={styles.badges}>
        {r.organization ? <span className={styles.note}>{t(r.visibility === "PRAYER_TEAM" ? "visibilityTeam" : "visibilityPastor")}</span> : null}
        {r.anonymous ? <span className={styles.note}>{r.organization ? "· " : ""}{t("anonymous")}</span> : null}
        {r.contactMe && r.contactChannel ? <span className={styles.note}>· {t("contact", { channel: t(r.contactChannel === "CALL" ? "call" : "whatsapp") })}</span> : null}
      </div>
      {r.status === "ANSWERED" ? <TestimonyBlock r={r} onChange={onChange} /> : null}
      {r.toIntercessors && r.status !== "ANSWERED" && r.status !== "CLOSED" ? <NotifyToggle r={r} onChange={onChange} /> : null}
      {r.toIntercessors ? <IntercessorsOfRequest requestId={r.id} items={r.intercessors ?? []} needsTestimony={r.status === "ANSWERED" && !r.testimony} /> : null}
      {wall && wallStatus ? (
        <p className={styles.note}>
          {t("wall", { status: t(`wallStatus.${wallStatus === "PENDING" && !r.organization ? "PENDING_ECLESIFY" : wallStatus}`) })}
          {wall.rejectionReason ? ` · ${t("reason", { reason: wall.rejectionReason })}` : ""}
        </p>
      ) : null}
      {confirming ? (
        <div className={styles.confirm} role="alertdialog" aria-label={warning ?? t("confirmDelete")}>
          <span>{warning ?? t("confirmDelete")}</span>
          <button
            type="button"
            className="btn btn-dark btn-sm"
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              try {
                const res = await deletePrayer(r.id, warning !== null);
                onDeleted(r.id);
                if (res.blockedUntil) {
                  onBlocked(res.blockedUntil);
                  toast(t("deletedBlocked", { date: formatDate(res.blockedUntil, locale) }));
                } else toast(t("deleted"));
              } catch (e) {
                if (e instanceof ApiError && e.status === 409 && e.code === "INTERCESSORS_ACTIVE") setWarning(e.message);
                else toast(messageOf(e));
              } finally {
                setBusy(false);
              }
            }}
          >
            {warning ? t("deleteAnyway") : t("confirmYes")}
          </button>
          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={() => {
              setConfirming(false);
              setWarning(null);
            }}
          >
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
              onClick={() => setAnswering(true)}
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
      {answering ? (
        <TestimonyDialog
          mode="answer"
          onClose={() => setAnswering(false)}
          onSubmit={async (form) => {
            onChange(await markPrayerAnswered(r.id, form ?? undefined));
            setAnswering(false);
            toast(t("answeredThanks"));
          }}
        />
      ) : null}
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
  const [now] = useState(() => Date.now());
  const [blockedUntil, setBlockedUntil] = useState<string | null>(null);
  const locale = useLocale() === "en" ? "en" : "fr";

  const load = useCallback(async (from: string | null) => {
    setLoading(true);
    setError(false);
    try {
      const page = await fetchMyPrayers(from);
      setItems((cur) => (from ? [...cur, ...page.items] : page.items));
      setCursor(page.nextCursor);
      if (page.blockedUntil !== undefined) setBlockedUntil(page.blockedUntil);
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
      {blockedUntil && new Date(blockedUntil).getTime() > now ? <p className={styles.note}>{t("blocked", { date: formatDate(blockedUntil, locale) })}</p> : null}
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
            <Request key={r.id} r={r} onChange={(n) => setItems((cur) => cur.map((x) => (x.id === n.id ? n : x)))} onDeleted={(id) => setItems((cur) => cur.filter((x) => x.id !== id))} onBlocked={setBlockedUntil} />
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
