"use client";
import { useLocale, useTranslations } from "next-intl";
import { QRCodeSVG } from "qrcode.react";
import { formatAmount, formatDate } from "@/lib/format";
import type { OrderView } from "@/lib/shop";
import styles from "./Shop.module.css";

/**
 * Détail d'une commande : articles, total, branche de retrait et, quand elle est payée ou prête,
 * le CODE DE RETRAIT en grand avec son QR (le jeton signé que le comptoir scanne).
 */
export function OrderDetail({ order: o }: { order: OrderView }) {
  const t = useTranslations("ShopOrder");
  const locale = useLocale();
  const money = (n: number) => formatAmount(n, o.currencySymbol, locale);
  const place = [o.branch.name, o.branch.city && o.branch.city !== o.branch.name ? o.branch.city : null].filter(Boolean).join(" · ");
  const toPick = o.status === "PAID" || o.status === "READY";
  return (
    <div className={styles.order}>
      {toPick && o.pickupCode ? (
        <div className={styles.pickup}>
          <p className="muted">{t("pickupCode")}</p>
          <p className={styles.code} aria-label={t("pickupCodeSpoken", { code: o.pickupCode.split("").join(" ") })}>
            {o.pickupCode}
          </p>
          {o.pickupToken ? (
            <div className={styles.qr}>
              <QRCodeSVG value={o.pickupToken} size={168} level="M" title={t("qrTitle")} role="img" />
            </div>
          ) : null}
          <p className="muted" style={{ fontSize: 14 }}>
            {o.status === "READY" ? t("readyHint") : t("pickupHint")}
          </p>
        </div>
      ) : null}

      <ul className={styles.lines} aria-label={t("items")}>
        {o.items.map((i) => (
          <li key={i.id}>
            <span>
              {i.quantity} × {i.productTitle}
              {i.variantName ? ` (${i.variantName})` : ""}
            </span>
            <strong>{money(i.lineTotal)}</strong>
          </li>
        ))}
      </ul>

      <dl className={styles.receipt}>
        {o.serviceFee > 0 && !o.providerFeesPaidByPayer ? (
          <>
            <dt>{t("subtotal")}</dt>
            <dd>{money(o.subtotal)}</dd>
            <dt>{t("serviceFee")}</dt>
            <dd>{money(o.serviceFee)}</dd>
          </>
        ) : null}
        <dt>{t("total")}</dt>
        <dd>{money(o.total)}</dd>
        <dt>{t("church")}</dt>
        <dd>{o.organization.name}</dd>
        <dt>{t("pickupPlace")}</dt>
        <dd>
          {place}
          {o.branch.address ? (
            <>
              <br />
              <span className="muted" style={{ fontWeight: 400 }}>
                {o.branch.address}
              </span>
            </>
          ) : null}
        </dd>
        <dt>{t("orderNumber")}</dt>
        <dd>{o.number}</dd>
        <dt>{t("date")}</dt>
        <dd>{formatDate(o.paidAt ?? o.createdAt, locale, { hour: "2-digit", minute: "2-digit" })}</dd>
      </dl>
    </div>
  );
}
