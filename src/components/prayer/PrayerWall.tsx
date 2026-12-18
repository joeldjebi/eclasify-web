"use client";
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { useCallback, useEffect, useRef, useState } from "react";
import { messageOf } from "@/lib/errors";
import { formatRelative } from "@/lib/format";
import { useSession } from "@/lib/client/hooks";
import { fetchWall, prayForPost, removeWallPost, reportWallPost } from "@/lib/client/prayer";
import { toast } from "@/lib/client/toast";
import type { WallPost } from "@/lib/prayer";
import { EmptyState } from "../EmptyState";
import { useRequireAuth } from "../Engagement";
import { Icon } from "../Icon";
import styles from "./Prayer.module.css";

/** Une publication du mur : texte public, prénom ou « Anonyme », « Je prie » et « Signaler ». */
export function WallCard({ post, onChange, onRemoved, showChurch = true }: { post: WallPost; onChange: (p: WallPost) => void; onRemoved: (id: string) => void; showChurch?: boolean }) {
  const t = useTranslations("Prayer.wall");
  const locale = useLocale();
  const requireAuth = useRequireAuth();
  const [busy, setBusy] = useState(false);
  const [reported, setReported] = useState(false);

  const pray = async () => {
    if (!requireAuth(t("signInPray")) || busy || post.prayedByMe) return;
    setBusy(true);
    try {
      const r = await prayForPost(post.id);
      onChange({ ...post, prayedByMe: true, prayCount: r.prayCount });
      toast(t("thanks"));
    } catch (e) {
      toast(messageOf(e));
    } finally {
      setBusy(false);
    }
  };
  const report = async () => {
    if (!requireAuth(t("signInReport"))) return;
    try {
      await reportWallPost(post.id);
      setReported(true);
      toast(t("reported"));
    } catch (e) {
      toast(messageOf(e));
    }
  };
  const remove = async () => {
    try {
      await removeWallPost(post.id);
      onRemoved(post.id);
      toast(t("removed"));
    } catch (e) {
      toast(messageOf(e));
    }
  };

  return (
    <article className={styles.post}>
      <p className={styles.postText}>{post.text}</p>
      <div className={styles.postMeta}>
        <strong>{post.displayName}</strong>
        <span aria-hidden="true">·</span>
        <time dateTime={post.createdAt}>{formatRelative(post.createdAt, new Date(), locale === "en" ? "en" : "fr")}</time>
        {!post.organization ? (
          <>
            <span aria-hidden="true">·</span>
            <Link href="/intercesseurs">{t("forIntercessors")}</Link>
          </>
        ) : showChurch ? (
          <>
            <span aria-hidden="true">·</span>
            <Link href={`/e/${post.organization.slug}`}>{t("forChurch", { church: post.organization.name })}</Link>
          </>
        ) : null}
      </div>
      <div className={styles.postFoot}>
        <div className={styles.badges}>
          {post.mine ? (
            <span className="faint">{t("ownPray")}</span>
          ) : (
            <button type="button" className="btn btn-soft" aria-pressed={post.prayedByMe} disabled={busy} onClick={pray}>
              {t("pray")}
            </button>
          )}
          <span className={styles.count}>{t("prayCount", { count: post.prayCount })}</span>
          {post.intercessorsCount ? <span className={styles.count}>· {t("intercessorsPray", { count: post.intercessorsCount })}</span> : null}
        </div>
        {post.mine ? (
          <button type="button" className={styles.quiet} onClick={remove}>
            <Icon name="trash" size={16} /> {t("remove")}
          </button>
        ) : reported ? (
          <span className="faint">{t("reported")}</span>
        ) : (
          <button type="button" className={styles.quiet} onClick={report}>
            <Icon name="flag" size={16} /> {t("report")}
          </button>
        )}
      </div>
    </article>
  );
}

/**
 * Fil du mur de prière, du plus récent au plus ancien, avec « Voir plus ». Un invité peut lire ;
 * pour prier ou signaler, il est invité à se connecter.
 */
export function PrayerWallFeed({ organizationId, scope, limit = 12, withMore = true, initial }: { organizationId?: string; scope?: "intercessors"; limit?: number; withMore?: boolean; initial?: WallPost[] }) {
  const t = useTranslations("Prayer.wall");
  const session = useSession();
  const [items, setItems] = useState<WallPost[]>(initial ?? []);
  const [cursor, setCursor] = useState<string | null>(null);
  const [more, setMore] = useState(false);
  const [loading, setLoading] = useState(!initial);
  const [error, setError] = useState(false);
  const started = useRef(false);

  const load = useCallback(
    async (from: string | null) => {
      setLoading(true);
      setError(false);
      try {
        const page = await fetchWall(organizationId, from, limit, scope);
        setItems((cur) => (from ? [...cur, ...page.items] : page.items));
        setCursor(page.nextCursor);
        setMore(Boolean(page.nextCursor));
      } catch {
        setError(true);
      } finally {
        setLoading(false);
      }
    },
    [organizationId, scope, limit],
  );

  const status = session.status;
  useEffect(() => {
    // Attend l'état de session : « Je prie » connaît ainsi les publications déjà priées
    if (status === "unknown") return;
    started.current = true;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- chargement initial du fil
    void load(null);
  }, [status, load]);

  if (error && items.length === 0) {
    return (
      <EmptyState icon="cloud" title={t("loadError")}>
        <button type="button" className="btn btn-soft" onClick={() => void load(null)}>
          {t("retry")}
        </button>
      </EmptyState>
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
    <div className={styles.feed} aria-busy={loading}>
      {items.map((p) => (
        <WallCard
          key={p.id}
          post={p}
          showChurch={!organizationId}
          onChange={(next) => setItems((cur) => cur.map((x) => (x.id === next.id ? next : x)))}
          onRemoved={(id) => setItems((cur) => cur.filter((x) => x.id !== id))}
        />
      ))}
      {withMore && more ? (
        <button type="button" className="btn btn-soft" style={{ alignSelf: "center" }} disabled={loading} onClick={() => void load(cursor)}>
          {t("more")}
        </button>
      ) : null}
      {session.status === "guest" && items.length > 0 ? <p className={styles.loginHint}>{t("signInPray")}</p> : null}
    </div>
  );
}

/** Mur général : filtre « Toutes / Intercesseurs » (publications sans église, validées par Eclesify). */
export function PrayerWallBoard() {
  const t = useTranslations("Prayer.wall");
  const [scope, setScope] = useState<"intercessors" | undefined>(undefined);
  return (
    <>
      <div className="segmented" role="radiogroup" aria-label={t("filter")}>
        {([undefined, "intercessors"] as const).map((s) => (
          <button key={s ?? "all"} type="button" role="radio" className="chip" aria-checked={scope === s} onClick={() => setScope(s)}>
            {t(s ? "filterIntercessors" : "filterAll")}
          </button>
        ))}
      </div>
      <PrayerWallFeed key={scope ?? "all"} scope={scope} />
    </>
  );
}
