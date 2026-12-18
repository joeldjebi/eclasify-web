"use client";
import { useLocale, useTranslations } from "next-intl";
import { useCallback, useEffect, useState } from "react";
import { messageOf } from "@/lib/errors";
import { formatRelative } from "@/lib/format";
import { useApi } from "@/lib/client/hooks";
import { fetchSubjects } from "@/lib/client/intercession";
import type { Commitment, Subject } from "@/lib/intercession";
import { EmptyState } from "../EmptyState";
import styles from "../prayer/Prayer.module.css";
import { CommitDialog } from "./CommitDialog";

/** « Sujets à porter » : demandes confiées aux intercesseurs, texte complet, filtre par besoin, pagination par curseur. */
export function Subjects({ timezone, onCommitted }: { timezone: string; onCommitted: (c: Commitment) => void }) {
  const t = useTranslations("Intercession.subjects");
  const locale = useLocale() === "en" ? "en" : "fr";
  const needs = useApi<{ items: { slug: string; label: string; shortLabel?: string }[] }>("catalog/needs");
  const [need, setNeed] = useState("");
  const [items, setItems] = useState<Subject[]>([]);
  const [cursor, setCursor] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [picked, setPicked] = useState<Subject | null>(null);

  const load = useCallback(async (from: string | null, filter: string) => {
    setLoading(true);
    setError(null);
    try {
      const page = await fetchSubjects(filter, from);
      setItems((cur) => (from ? [...cur, ...page.items] : page.items));
      setCursor(page.nextCursor);
    } catch (e) {
      setError(messageOf(e) || t("loadError"));
    } finally {
      setLoading(false);
    }
  }, [t]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- chargement initial / changement de filtre
    void load(null, need);
  }, [need, load]);

  return (
    <div className={styles.section}>
      <div className={styles.field}>
        <label className={styles.label} htmlFor="int-besoin">
          {t("filter")}
        </label>
        <select id="int-besoin" className="input" value={need} onChange={(e) => setNeed(e.target.value)}>
          <option value="">{t("all")}</option>
          {(needs.data?.items ?? []).map((n) => (
            <option key={n.slug} value={n.slug}>
              {n.shortLabel ?? n.label}
            </option>
          ))}
        </select>
      </div>
      {error ? (
        <p className={styles.error} role="alert">
          {error}
        </p>
      ) : null}
      {!loading && !error && items.length === 0 ? (
        <EmptyState icon="handHeart" title={t("empty")}>
          <p className="muted">{t("emptyText")}</p>
        </EmptyState>
      ) : (
        <div className={styles.feed} aria-busy={loading}>
          {items.map((s) => (
            <article key={s.id} className={styles.request}>
              <div className={styles.badges}>
                {s.need ? <span className={styles.badge}>{s.need.label}</span> : null}
                {s.status === "PRAYED" ? <span className={`${styles.badge} ${styles.badgeBlue}`}>{t("prayed")}</span> : null}
                <span className="faint" style={{ fontSize: 13 }}>
                  {s.anonymous ? t("anonymous") : s.displayName} · {formatRelative(s.createdAt, new Date(), locale)}
                </span>
              </div>
              <p className={styles.postText}>{s.text}</p>
              <div className={styles.postFoot}>
                <div className={styles.badges}>
                  <span className={styles.count}>{t("count", { count: s.committedCount, max: s.maxIntercessors })}</span>
                  {s.full ? <span className={styles.badge}>{t("full")}</span> : null}
                </div>
                <button type="button" className="btn btn-primary btn-sm" disabled={s.full} onClick={() => setPicked(s)}>
                  {t("pray")}
                </button>
              </div>
            </article>
          ))}
          {cursor ? (
            <button type="button" className="btn btn-soft" style={{ alignSelf: "center" }} disabled={loading} onClick={() => void load(cursor, need)}>
              {t("more")}
            </button>
          ) : null}
        </div>
      )}
      {picked ? (
        <CommitDialog
          subject={picked}
          timezone={timezone}
          onClose={() => setPicked(null)}
          onDone={(c) => {
            setItems((cur) => cur.filter((x) => x.id !== picked.id));
            setPicked(null);
            onCommitted(c);
          }}
        />
      ) : null}
    </div>
  );
}
