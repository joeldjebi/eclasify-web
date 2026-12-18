"use client";
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { formatAmount } from "@/lib/format";
import { messageOf } from "@/lib/errors";
import { useSession } from "@/lib/client/hooks";
import { createOrder, fetchOrder, fetchShopQuote } from "@/lib/client/shop";
import { saveLastPayChannel } from "@/lib/client/storage";
import { instructionsOf, type ValidationItem } from "@/lib/payment";
import { branchesFor, clampQuantity, maxQuantity, orderOutcome, priceLabel, type ShopProduct, type ShopQuote } from "@/lib/shop";
import { Cover } from "./Cover";
import { Icon } from "./Icon";
import { ChannelPicker, PaymentWait, useChannelChoice } from "./PaymentChannels";
import styles from "./Shop.module.css";

/**
 * Page produit : photos, variante, branche de retrait (avec stock), quantité (≤ stock), devis, « Acheter ».
 * Acheter crée la commande côté API (stock réservé 30 minutes) puis envoie sur la page sécurisée de FineoPay ;
 * le retour se fait sur /boutique/retour/[id].
 */
export function ProductView({ product: p }: { product: ShopProduct }) {
  const t = useTranslations("Shop");
  const locale = useLocale();
  const session = useSession();
  const router = useRouter();
  const pathname = usePathname();
  const money = (n: number) => formatAmount(n, p.currencySymbol, locale);

  const [shot, setShot] = useState(0);
  const [variantPick, setVariantPick] = useState<string | null>(null);
  const [branchPick, setBranchPick] = useState<string | null>(null);
  const [qtyPick, setQtyPick] = useState(1);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [waiting, setWaiting] = useState<{ id: string; items: ValidationItem[] } | null>(null);
  const choice = useChannelChoice();
  const { channel, onQuote } = choice;

  // Valeurs effectives : le choix du fidèle s'il reste valable, sinon la première option possible
  const variant = p.variants.find((v) => v.id === variantPick && v.available) ?? p.variants.find((v) => v.available) ?? null;
  const branches = branchesFor(p, variant?.id ?? null);
  const branch = branches.find((b) => b.id === branchPick) ?? branches[0] ?? null;
  const max = maxQuantity(p, variant?.id ?? null, branch?.id ?? null);
  const qty = clampQuantity(qtyPick, max);
  const canBuy = !!variant && !!branch && max > 0;

  // Devis : après un court délai, jamais bloquant (sans devis, on montre le prix × quantité)
  const [settled, setSettled] = useState<{ key: string; quote: ShopQuote | null } | null>(null);
  const key = variant && branch ? `${variant.id}|${branch.id}|${qty}|${channel ?? ""}` : "";
  useEffect(() => {
    if (!canBuy || !variant || !branch) return;
    const ctl = new AbortController();
    const timer = setTimeout(() => {
      fetchShopQuote(variant.id, branch.id, qty, ctl.signal, channel)
        .then((q) => {
          if (ctl.signal.aborted) return;
          onQuote(q);
          setSettled({ key, quote: q });
        })
        .catch(() => !ctl.signal.aborted && setSettled({ key, quote: null }));
    }, 300);
    return () => {
      clearTimeout(timer);
      ctl.abort();
    };
  }, [canBuy, variant, branch, qty, key, channel, onQuote]);
  const quote = canBuy && settled?.key === key ? settled.quote : null;
  const quoting = canBuy && settled?.key !== key;
  const providerFees = quote?.providerFeesPaidByPayer === true;
  const showFee = !!quote && !providerFees && quote.serviceFee > 0;

  const buy = async () => {
    if (!canBuy || !variant || !branch || busy || choice.needsChannel) return;
    if (session.status !== "authenticated") {
      router.push(`/connexion?next=${encodeURIComponent(pathname)}`);
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const order = await createOrder(variant.id, branch.id, qty, channel);
      if (channel) saveLastPayChannel(channel);
      if (order.checkoutUrl) {
        window.location.assign(order.checkoutUrl);
        return;
      }
      const items = instructionsOf(order);
      if (!items) throw new Error("no checkout url");
      setWaiting({ id: order.id, items });
      setBusy(false);
    } catch (e) {
      setError(e instanceof Error && e.message === "no checkout url" ? t("paymentUnavailable") : messageOf(e));
      setBusy(false);
    }
  };

  const images = p.images.length > 0 ? p.images : p.image ? [p.image] : [];
  const price = variant ? money(variant.price) : priceLabel(p, (x) => t("from", { price: x }), locale);
  const place = (b: { name: string; city: string | null }) => (b.city && b.city !== b.name ? `${b.name} (${b.city})` : b.name);

  if (waiting) {
    return (
      <PaymentWait
        items={waiting.items}
        resultHref={`/boutique/retour/${waiting.id}`}
        poll={() => fetchOrder(waiting.id).then((o) => orderOutcome(o.status))}
      />
    );
  }

  return (
    <div className={styles.product}>
      <div className={styles.gallery}>
        <Cover src={images[shot] ?? null} title={p.title} priority />
        {images.length > 1 ? (
          <div className={styles.thumbs}>
            {images.map((src, i) => (
              <button key={src} type="button" className={styles.thumb} aria-current={i === shot} aria-label={t("photoN", { n: i + 1 })} onClick={() => setShot(i)}>
                <Cover src={src} title={p.title} />
              </button>
            ))}
          </div>
        ) : null}
      </div>

      <form
        className={styles.buy}
        onSubmit={(e) => {
          e.preventDefault();
          void buy();
        }}
      >
        <div>
          <p className="muted" style={{ fontSize: 14 }}>
            <Link href={`/e/${p.organization.slug}#boutique`}>{p.organization.name}</Link>
          </p>
          <h1 className={styles.pTitle}>{p.title}</h1>
        </div>
        {price ? <p className={styles.pPrice}>{price}</p> : null}
        {!p.available ? <p className="notice">{t("soldOutLong")}</p> : null}
        {p.description ? <p className={styles.desc}>{p.description}</p> : null}

        {p.variants.length > 1 ? (
          <fieldset className={styles.field}>
            <legend className={styles.legend}>{t("variant")}</legend>
            <div className={styles.chips} role="radiogroup">
              {p.variants.map((v) => (
                <button
                  key={v.id}
                  type="button"
                  role="radio"
                  className="chip"
                  aria-checked={variant?.id === v.id}
                  disabled={!v.available}
                  onClick={() => setVariantPick(v.id)}
                >
                  {v.name} · {money(v.price)}
                  {!v.available ? ` (${t("soldOut")})` : ""}
                </button>
              ))}
            </div>
          </fieldset>
        ) : null}

        {canBuy && branch ? (
          <>
            <label className={styles.field}>
              <span className={styles.legend}>{t("pickupBranch")}</span>
              <select className={`input ${styles.select}`} value={branch.id} onChange={(e) => setBranchPick(e.target.value)}>
                {branches.map((b) => (
                  <option key={b.id} value={b.id}>
                    {place(b)}
                  </option>
                ))}
              </select>
              {branch.address ? <span className="muted" style={{ fontSize: 13 }}>{branch.address}</span> : null}
            </label>

            <div className={styles.field}>
              <span className={styles.legend} id="qty-l">
                {t("quantity")}
              </span>
              <div className={styles.qty} role="group" aria-labelledby="qty-l">
                <button type="button" className={styles.qtyBtn} aria-label={t("less")} disabled={qty <= 1} onClick={() => setQtyPick(qty - 1)}>
                  −
                </button>
                <input
                  inputMode="numeric"
                  aria-label={t("quantity")}
                  value={qty}
                  onChange={(e) => setQtyPick(clampQuantity(Number(e.target.value.replace(/\D/g, "")), max))}
                />
                <button type="button" className={styles.qtyBtn} aria-label={t("more1")} disabled={qty >= max} onClick={() => setQtyPick(qty + 1)}>
                  +
                </button>
                <span className="muted" style={{ fontSize: 13 }}>
                  {t("maxQty", { max })}
                </span>
              </div>
            </div>

            {choice.channels ? <ChannelPicker channels={choice.channels} value={channel} onChange={choice.setChannel} /> : null}

            {quote ? (
              <div aria-live="polite">
                <dl className={styles.receipt} aria-label={t("quoteLabel")}>
                  <dt>{t("quotePrice", { qty })}</dt>
                  <dd>{money(quote.subtotal)}</dd>
                  {showFee ? (
                    <>
                      <dt>{t("quoteFee")}</dt>
                      <dd>{money(quote.serviceFee)}</dd>
                    </>
                  ) : null}
                  <dt>
                    <strong>{t("quoteTotal")}</strong>
                  </dt>
                  <dd>
                    <strong>{money(quote.total)}</strong>
                  </dd>
                </dl>
                {providerFees ? (
                  <p className="muted" style={{ fontSize: 13, marginTop: 6 }}>
                    {t("providerFeeNote")}
                  </p>
                ) : showFee ? (
                  <p className="muted" style={{ fontSize: 13, marginTop: 6 }}>
                    {t("feeExplain")}
                  </p>
                ) : null}
              </div>
            ) : quoting ? (
              <p className="muted" style={{ fontSize: 13 }} aria-busy="true">
                {t("quoteLoading")}
              </p>
            ) : null}
          </>
        ) : null}

        {error ? (
          <p className="notice" role="alert">
            {error}
          </p>
        ) : null}
        {session.status === "guest" && canBuy ? (
          <p className="muted" style={{ fontSize: 14 }}>
            {t("signInFirst")}
          </p>
        ) : null}
        <button type="submit" className="btn btn-primary btn-lg" disabled={!canBuy || busy || choice.needsChannel}>
          <Icon name="bag" size={18} /> {busy ? t("redirecting") : quote ? t("buyAmount", { amount: money(quote.total) }) : t("buy")}
        </button>
        <p className="muted" style={{ fontSize: 13, display: "flex", gap: 6, alignItems: "center" }}>
          <Icon name="lock" size={14} /> {t("secure")}
        </p>

        {p.teachings.length > 0 || p.series.length > 0 ? (
          <div>
            <p className={styles.legend}>{t("linked")}</p>
            <div className={styles.related}>
              {p.teachings.map((x) => (
                <Link key={x.id} href={`/t/${x.id}`} className="chip">
                  {x.title}
                </Link>
              ))}
              {p.series.map((x) => (
                <Link key={x.id} href={`/serie/${x.id}`} className="chip">
                  {x.title}
                </Link>
              ))}
            </div>
          </div>
        ) : null}
      </form>
    </div>
  );
}
