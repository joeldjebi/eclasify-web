"use client";
import { useLocale, useTranslations } from "next-intl";
import Link from "next/link";
import { useEffect, useState } from "react";
import { formatAmount, formatRelative } from "@/lib/format";
import { messageOf } from "@/lib/errors";
import { useSession } from "@/lib/client/hooks";
import { fetchMyOrders } from "@/lib/client/shop";
import type { OrderView } from "@/lib/shop";
import { EmptyState } from "./EmptyState";
import { OrderDetail } from "./OrderDetail";
import styles from "./Shop.module.css";

/** « Mes achats » : commandes du fidèle (les plus récentes d'abord, par pages), détail avec code et QR au clic. */
export function MyOrders({ signIn }: { signIn: React.ReactNode }) {
  const t = useTranslations("ShopOrder");
  const locale = useLocale();
  const s = useSession();
  const [items, setItems] = useState<OrderView[]>([]);
  const [cursor, setCursor] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [open, setOpen] = useState<string | null>(null);
  const authenticated = s.status === "authenticated";

  useEffect(() => {
    if (!authenticated) return;
    const ctl = new AbortController();
    fetchMyOrders(null, 20, ctl.signal)
      .then((r) => {
        setItems(r.items);
        setCursor(r.nextCursor);
        // Une commande prête à retirer s'ouvre d'elle-même : c'est le code qu'on vient chercher
        setOpen(r.items.find((o) => o.status === "PAID" || o.status === "READY")?.id ?? null);
      })
      .catch((e) => !ctl.signal.aborted && setError(messageOf(e)))
      .finally(() => !ctl.signal.aborted && setLoading(false));
    return () => ctl.abort();
  }, [authenticated]);

  const more = async () => {
    setLoading(true);
    try {
      const r = await fetchMyOrders(cursor);
      setItems((prev) => [...prev, ...r.items]);
      setCursor(r.nextCursor);
    } catch (e) {
      setError(messageOf(e));
    } finally {
      setLoading(false);
    }
  };

  if (s.status === "guest") return <>{signIn}</>;
  if (s.status === "unknown" || (loading && items.length === 0)) return <p className="muted">{t("loading")}</p>;
  if (error && items.length === 0) return <p className="notice">{t("loadError")}</p>;
  if (items.length === 0)
    return (
      <EmptyState icon="bag" title={t("emptyTitle")}>
        <p>{t("emptyText")}</p>
      </EmptyState>
    );

  return (
    <div>
      {items.map((o) => {
        const expanded = open === o.id;
        const failed = o.status === "CANCELLED" || o.status === "EXPIRED";
        return (
          <div key={o.id}>
            <button type="button" className={styles.row} aria-expanded={expanded} onClick={() => setOpen(expanded ? null : o.id)}>
              <span className={styles.rowHead}>
                <strong>{o.items.map((i) => i.productTitle).join(", ")}</strong>
                <strong style={{ whiteSpace: "nowrap", opacity: failed ? 0.55 : 1 }}>{formatAmount(o.total, o.currencySymbol, locale)}</strong>
              </span>
              <span className={styles.rowMeta}>
                {o.organization.name} · {formatRelative(o.paidAt ?? o.createdAt, undefined, locale)} · {t(`status.${o.status}`)}
              </span>
            </button>
            {expanded ? (
              <div className={styles.rowBody}>
                {o.status === "PENDING_PAYMENT" && o.checkoutUrl ? (
                  <p style={{ marginBottom: 12 }}>
                    <a href={o.checkoutUrl} className="btn btn-primary">
                      {t("finishPayment")}
                    </a>
                  </p>
                ) : null}
                <OrderDetail order={o} />
                <p style={{ marginTop: 12 }}>
                  <Link href={`/e/${o.organization.slug}#boutique`} className="section-link">
                    {t("backToShop")}
                  </Link>
                </p>
              </div>
            ) : null}
          </div>
        );
      })}
      {error ? <p className="notice">{error}</p> : null}
      {cursor ? (
        <div className={styles.more}>
          <button type="button" className="btn btn-soft" disabled={loading} onClick={() => void more()}>
            {t("more")}
          </button>
        </div>
      ) : null}
    </div>
  );
}
