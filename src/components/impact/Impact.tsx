"use client";
import { useLocale } from "next-intl";
import { useCallback, useEffect, useMemo, useState } from "react";
import { formatCount } from "@/lib/format";
import {
  applyRemoved,
  applySaved,
  helpedLabel,
  helpedTitle,
  impactErrorMessage,
  reasonBreakdown,
  statusText,
  type ImpactSummary,
  type TestimonyPage,
} from "@/lib/impact";
import { useSession } from "@/lib/client/hooks";
import { fetchImpact, fetchTestimonies, ImpactContext, removeImpact, useImpact, type ImpactStore } from "@/lib/client/impact";
import { toast } from "@/lib/client/toast";
import type { TestimonyFormat } from "@/lib/testimony";
import { useRequireAuth } from "../Engagement";
import { Icon } from "../Icon";
import { ImpactSheet } from "./ImpactSheet";
import { TestimonyCard } from "./Testimonies";
import { TestimonyMediaView } from "./TestimonyMedia";
import { useImpactT } from "./useImpactT";
import styles from "./Impact.module.css";

/**
 * État d'impact d'une page de message : résumé public rendu côté serveur, complété par l'état
 * personnel (« mine ») une fois connecté ; la feuille d'envoi est rendue ici, une seule fois.
 */
export function ImpactProvider({
  teachingId,
  initial,
  children,
}: {
  teachingId: string;
  initial: ImpactSummary;
  children: React.ReactNode;
}) {
  const s = useSession();
  const t = useImpactT();
  const requireAuth = useRequireAuth();
  const [summary, setSummary] = useState<ImpactSummary>(initial);
  const [open, setOpen] = useState(false);
  const [format, setFormat] = useState<TestimonyFormat>("TEXT");

  useEffect(() => {
    if (s.status !== "authenticated") return;
    const ctrl = new AbortController();
    fetchImpact(teachingId, ctrl.signal)
      .then((r) => setSummary(r))
      .catch(() => undefined);
    return () => ctrl.abort();
  }, [s.status, teachingId]);

  const openSheet = useCallback(
    (f: TestimonyFormat = "TEXT") => {
      if (!requireAuth(t("login"))) return;
      setFormat(f);
      setOpen(true);
    },
    [requireAuth, t],
  );

  const store = useMemo<ImpactStore>(() => ({ teachingId, summary, setSummary, openSheet }), [teachingId, summary, openSheet]);

  return (
    <ImpactContext.Provider value={store}>
      {children}
      {open ? (
        <ImpactSheet
          target={{ kind: "teaching", id: teachingId }}
          initialFormat={format}
          mine={summary.mine}
          onClose={() => setOpen(false)}
          onSaved={(r, d) => setSummary((x) => applySaved(x, r, d))}
          onRemoved={(r) => {
            setSummary((x) => applyRemoved(x, r));
            toast(t("removed"));
          }}
        />
      ) : null}
    </ImpactContext.Provider>
  );
}

/** Pastille « Ce message m'a aidé » (cœur-main + compteur), à côté de J'aime et Partager. */
export function HelpedButton() {
  const store = useImpact();
  const t = useImpactT();
  const locale = useLocale();
  if (!store) return null;
  const { summary, openSheet } = store;
  const helped = !!summary.mine;
  return (
    <button
      type="button"
      className={styles.helped}
      aria-pressed={helped}
      aria-haspopup="dialog"
      aria-label={helpedLabel(summary.helpedCount, t, locale)}
      title={helped ? t("helpedEdit") : t("helped")}
      onClick={() => openSheet()}
    >
      <Icon name="handHeart" size={20} filled={false} />
      <span className={styles.helpedText} aria-hidden="true">
        {helped ? t("helpedShort") : t("helped")}
      </span>
      {summary.helpedCount > 0 ? <span aria-hidden="true">{formatCount(summary.helpedCount, locale)}</span> : null}
    </button>
  );
}

/** Mon « m'a aidé » et le statut de mon témoignage (en relecture, publié, non retenu). */
function MineCard() {
  const store = useImpact();
  const ti = useImpactT();
  const [busy, setBusy] = useState(false);
  if (!store?.summary.mine) return null;
  const { summary, setSummary, openSheet, teachingId } = store;
  const mine = summary.mine!;
  const t = mine.testimony;
  const st = t ? statusText(t, ti) : null;

  const remove = async () => {
    setBusy(true);
    try {
      const r = await removeImpact(teachingId);
      setSummary((x) => applyRemoved(x, r));
      toast(ti("removed"));
    } catch (e) {
      toast(impactErrorMessage(e, ti));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className={styles.mine} aria-label={ti("yourFeedback")}>
      <p className={styles.mineHead}>
        <Icon name="handHeart" size={18} /> {t ? ti("yourTestimony") : ti("helpedYou")}
        {st ? <span className={`${styles.status} ${t?.status === "APPROVED" ? styles.statusAPPROVED : ""}`}>{st.title}</span> : null}
      </p>
      {t && t.text ? <p className={styles.mineText}>{t.text}</p> : null}
      {t?.media ? <TestimonyMediaView media={t.media} who={ti("yourTestimony")} /> : null}
      {st ? <p className={styles.mineDetail}>{st.detail}</p> : <p className={styles.mineDetail}>{ti("thanksForSaying")}</p>}
      <div className={styles.mineActions}>
        <button type="button" className="btn btn-soft btn-sm" onClick={() => openSheet()}>
          <Icon name="edit" size={16} /> {t ? ti("edit") : ti("addTestimony")}
        </button>
        <button type="button" className="btn btn-ghost btn-sm" onClick={() => void remove()} disabled={busy}>
          {ti("remove")}
        </button>
      </div>
    </div>
  );
}

/**
 * Section « Ce message a aidé N personnes » : répartition des raisons, mon témoignage, puis les
 * témoignages publiés (rendus côté serveur, « Voir plus » ensuite). Rien tant qu'il n'y a rien à montrer.
 */
export function ImpactSection({ initial, now }: { initial: TestimonyPage | null; now?: string }) {
  const store = useImpact();
  const t = useImpactT();
  const locale = useLocale();
  const [page, setPage] = useState<TestimonyPage>(initial ?? { items: [], nextCursor: null });
  const [loading, setLoading] = useState(false);
  const renderedAt = useMemo(() => (now ? new Date(now) : undefined), [now]);
  if (!store) return null;
  const { summary, teachingId, openSheet } = store;
  const parts = reasonBreakdown(summary.reasons, t, locale);
  if (summary.helpedCount <= 0 && page.items.length === 0 && !summary.mine) return null;

  const more = async () => {
    if (!page.nextCursor || loading) return;
    setLoading(true);
    try {
      const r = await fetchTestimonies(teachingId, page.nextCursor);
      setPage((p) => {
        const seen = new Set(p.items.map((x) => x.id));
        return { items: [...p.items, ...r.items.filter((x) => !seen.has(x.id))], nextCursor: r.nextCursor };
      });
    } catch (e) {
      toast(impactErrorMessage(e, t));
    } finally {
      setLoading(false);
    }
  };

  return (
    <section className={styles.section} aria-labelledby="impact-titre" id="temoignages">
      <div className={styles.sectionHead}>
        <span className={styles.sectionIcon} aria-hidden="true">
          <Icon name="handHeart" size={20} />
        </span>
        <h2 id="impact-titre" className="section-title">
          {summary.helpedCount > 0 ? helpedTitle(summary.helpedCount, t, locale) : t("testimonies")}
        </h2>
      </div>
      {parts.length > 0 ? (
        <ul className={styles.breakdown} aria-label={t("breakdownLabel")}>
          {parts.map((p) => (
            <li key={p.reason}>{p.text}</li>
          ))}
        </ul>
      ) : null}
      {summary.mine ? (
        <MineCard />
      ) : (
        <p>
          <button type="button" className="btn btn-soft btn-sm" onClick={() => openSheet()}>
            <Icon name="handHeart" size={16} /> {t("sayIt")}
          </button>
        </p>
      )}
      {page.items.length > 0 ? (
        <ul className={styles.list}>
          {page.items.map((x) => (
            <li key={x.id}>
              <TestimonyCard t={x} now={renderedAt} />
            </li>
          ))}
        </ul>
      ) : null}
      {page.nextCursor ? (
        <p>
          <button type="button" className="btn btn-soft btn-sm" onClick={() => void more()} disabled={loading}>
            {loading ? t("loading") : t("seeMore")}
          </button>
        </p>
      ) : null}
    </section>
  );
}
