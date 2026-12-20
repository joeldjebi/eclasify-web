"use client";
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { formatCount } from "@/lib/format";
import { messageOf } from "@/lib/errors";
import { useSession } from "@/lib/client/hooks";
import { api } from "@/lib/client/session";
import { followServant, reportServant, unfollowServant } from "@/lib/client/servants";
import { toast } from "@/lib/client/toast";
import { SERVANT_REASON_MAX, SERVANT_REASON_MIN, type ServantDetail } from "@/lib/servants";
import { useRequireAuth } from "../Engagement";
import { Icon } from "../Icon";
import styles from "../prayer/Prayer.module.css";

/**
 * Abonnés, « Suivre » / « Abonné », « Signaler » et « C'est votre page » d'un serviteur. La page est en cache
 * (anonyme) : l'état personnel (`following`, `isMine`) est relu côté navigateur une fois connecté.
 */
export function ServantActions({ id, slug, followers }: { id: string; slug: string; followers: number }) {
  const t = useTranslations("Servants");
  const te = useTranslations("Engagement");
  const tc = useTranslations("Common");
  const locale = useLocale();
  const s = useSession();
  const requireAuth = useRequireAuth();
  const [following, setFollowing] = useState(false);
  const [count, setCount] = useState(followers);
  const [mine, setMine] = useState(false);
  const [busy, setBusy] = useState(false);
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [reported, setReported] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);

  const authenticated = s.status === "authenticated";
  useEffect(() => {
    if (!authenticated) return;
    let alive = true;
    api<ServantDetail>(`servants/${encodeURIComponent(slug)}`)
      .then((d) => {
        if (!alive) return;
        setFollowing(d.following);
        setMine(d.isMine);
        setCount(d.followers);
      })
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, [authenticated, slug]);

  const toggle = async () => {
    if (!requireAuth(te("followLogin")) || busy) return;
    const next = !following;
    setBusy(true);
    setFollowing(next);
    try {
      const r = await (next ? followServant(id) : unfollowServant(id));
      setFollowing(r.following);
      setCount(r.followers);
    } catch (e) {
      setFollowing(!next);
      toast(messageOf(e));
    } finally {
      setBusy(false);
    }
  };

  const openReport = () => {
    if (!requireAuth(t("reportLogin"))) return;
    setOpen((v) => !v);
  };

  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    const text = reason.trim();
    if (text.length < SERVANT_REASON_MIN || text.length > SERVANT_REASON_MAX) {
      setError(t("reasonInvalid"));
      return;
    }
    setSending(true);
    setError(null);
    try {
      await reportServant(id, text);
      setReported(true);
      setOpen(false);
      toast(t("reported"));
    } catch (err) {
      setError(messageOf(err));
    } finally {
      setSending(false);
    }
  };

  return (
    <>
      <span className="muted">{tc("followers", { count, n: formatCount(count, locale) })}</span>
      {mine ? (
        <Link href="/profil/serviteur" className="btn btn-soft">
          <Icon name="user" size={16} /> {t("itsYourPage")}
        </Link>
      ) : (
        <>
          <button type="button" className={`btn ${following ? "btn-soft" : "btn-dark"}`} aria-pressed={following} onClick={toggle} disabled={busy}>
            {following ? (
              <>
                <Icon name="check" size={16} /> {te("following")}
              </>
            ) : (
              te("follow")
            )}
          </button>
          {reported ? (
            <span className="muted">{t("reportedShort")}</span>
          ) : (
            <button type="button" className="btn btn-ghost" aria-expanded={open} onClick={openReport}>
              <Icon name="flag" size={16} /> {t("report")}
            </button>
          )}
        </>
      )}
      {open ? (
        <form className={styles.form} onSubmit={send} noValidate style={{ flexBasis: "100%" }}>
          <div className={styles.field}>
            <label className={styles.label} htmlFor="srv-report">
              {t("reportReason")}
            </label>
            <textarea id="srv-report" className={styles.textarea} style={{ minHeight: 90 }} value={reason} maxLength={SERVANT_REASON_MAX} onChange={(e) => setReason(e.target.value)} />
          </div>
          {error ? (
            <p className={styles.error} role="alert">
              {error}
            </p>
          ) : null}
          <div className={styles.actions}>
            <button type="submit" className="btn btn-primary btn-sm" disabled={sending}>
              {sending ? t("sending") : t("reportSend")}
            </button>
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => setOpen(false)}>
              {t("cancel")}
            </button>
          </div>
        </form>
      ) : null}
    </>
  );
}
