"use client";
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { useCallback, useEffect, useState } from "react";
import { formatAmount, formatDate } from "@/lib/format";
import { useSession } from "@/lib/client/hooks";
import { fetchMyOfferings } from "@/lib/client/offering";
import type { Offering } from "@/lib/offering";
import { EmptyState } from "../EmptyState";
import styles from "../prayer/Prayer.module.css";

/** « Mes offrandes » : remerciements donnés aux intercesseurs (paiements abandonnés exclus par l'API). */
export function MyOfferings() {
  const t = useTranslations("MyOfferings");
  const locale = useLocale() === "en" ? "en" : "fr";
  const session = useSession();
  const [items, setItems] = useState<Offering[]>([]);
  const [cursor, setCursor] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  const load = useCallback(async (from: string | null) => {
    setLoading(true);
    setError(false);
    try {
      const page = await fetchMyOfferings(from);
      setItems((cur) => (from ? [...cur, ...page.items] : page.items));
      setCursor(page.nextCursor);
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
          <Link href="/connexion?next=/profil/offrandes" className="btn btn-primary">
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
          {items.map((o) => (
            <article key={o.id} className={styles.request}>
              <div className={styles.badges}>
                <strong>{formatAmount(o.amount, o.currencySymbol, locale)}</strong>
                <span className={`${styles.badge} ${o.status === "SUCCEEDED" ? styles.badgeGreen : ""}`}>{t(`status.${o.status}`)}</span>
                <span className="faint" style={{ fontSize: 13 }}>
                  {formatDate(o.paidAt ?? o.createdAt, locale)}
                </span>
              </div>
              <p className={styles.progress}>
                {t("to", { name: o.intercessor.displayName })}
                {o.anonymous ? ` · ${t("anonymous")}` : ""}
              </p>
              {o.message ? <p className={styles.quote}>« {o.message} »</p> : null}
            </article>
          ))}
          {cursor ? (
            <button type="button" className="btn btn-soft" style={{ alignSelf: "center" }} disabled={loading} onClick={() => void load(cursor)}>
              {t("more")}
            </button>
          ) : null}
        </div>
      )}
    </div>
  );
}
