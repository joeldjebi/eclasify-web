"use client";
import { useLocale, useTranslations } from "next-intl";
import { useState } from "react";
import { messageOf } from "@/lib/errors";
import { formatDate } from "@/lib/format";
import { useSession } from "@/lib/client/hooks";
import { reportTestimony } from "@/lib/client/prayer";
import { api } from "@/lib/client/session";
import { toast } from "@/lib/client/toast";
import type { PublicTestimony } from "@/lib/intercession";
import { PrayerTestimonyContent } from "../prayer/PrayerTestimonyContent";
import styles from "../prayer/Prayer.module.css";

/** Témoignages publiés d'un intercesseur : pagination par curseur, « Signaler » si connecté. */
export function PublicTestimonies({ intercessorId, initial, nextCursor }: { intercessorId: string; initial: PublicTestimony[]; nextCursor: string | null }) {
  const t = useTranslations("IntercessorsPublic");
  const locale = useLocale() === "en" ? "en" : "fr";
  const session = useSession();
  const [items, setItems] = useState(initial);
  const [cursor, setCursor] = useState(nextCursor);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  const [reported, setReported] = useState<string[]>([]);

  const more = async () => {
    if (!cursor || busy) return;
    setBusy(true);
    setError(false);
    try {
      const page = await api<{ items: PublicTestimony[]; nextCursor: string | null }>(`intercessors/${intercessorId}/testimonies?${new URLSearchParams({ limit: "10", cursor }).toString()}`);
      setItems((cur) => [...cur, ...page.items]);
      setCursor(page.nextCursor);
    } catch {
      setError(true);
    } finally {
      setBusy(false);
    }
  };
  const report = async (id: string) => {
    try {
      await reportTestimony(id);
      setReported((cur) => [...cur, id]);
      toast(t("reported"));
    } catch (e) {
      toast(messageOf(e));
    }
  };

  if (items.length === 0) return <p className="muted">{t("noTestimonies")}</p>;
  return (
    <div className={styles.feed}>
      {items.map((x) => (
        <article key={x.id} className={styles.post}>
          <PrayerTestimonyContent text={x.text} format={x.format} media={x.media} who={x.displayName} />
          <div className={styles.postFoot}>
            <span className={styles.postMeta}>
              <strong>{x.displayName}</strong>
              {x.city ? (
                <>
                  <span aria-hidden="true">·</span>
                  <span>{x.city}</span>
                </>
              ) : null}
              <span aria-hidden="true">·</span>
              <time dateTime={x.createdAt}>{formatDate(x.createdAt, locale)}</time>
            </span>
            {session.status === "authenticated" && !reported.includes(x.id) ? (
              <button type="button" className={styles.quiet} onClick={() => void report(x.id)}>
                {t("report")}
              </button>
            ) : null}
          </div>
        </article>
      ))}
      {error ? (
        <p className={styles.error} role="alert">
          {t("loadError")}
        </p>
      ) : null}
      {cursor ? (
        <button type="button" className="btn btn-soft" style={{ alignSelf: "center" }} disabled={busy} onClick={() => void more()}>
          {t("more")}
        </button>
      ) : null}
    </div>
  );
}
