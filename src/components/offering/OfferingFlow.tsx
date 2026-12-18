"use client";
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { ApiError, messageOf } from "@/lib/errors";
import { formatAmount } from "@/lib/format";
import { useSession } from "@/lib/client/hooks";
import { createOffering, fetchOffering, fetchOfferingQuote } from "@/lib/client/offering";
import { fetchMyPrayer } from "@/lib/client/prayer";
import { saveLastPayChannel } from "@/lib/client/storage";
import { OFFERING_MESSAGE_MAX, OFFERING_SUGGESTED, offeringAmountProblem, offeringOutcome, type OfferingQuote } from "@/lib/offering";
import { instructionsOf, type ValidationItem } from "@/lib/payment";
import type { PrayerIntercessor } from "@/lib/prayer";
import { Avatar } from "../Cover";
import { Icon } from "../Icon";
import { ChannelPicker, PaymentWait, useChannelChoice } from "../PaymentChannels";
import styles from "../SeedFlow.module.css";

/**
 * Offrande à un intercesseur : un remerciement libre, jamais une condition. Même parcours que la semence :
 * montant, mot, devis (montant, frais, total), puis page sécurisée de paiement ; retour sur /offrande/retour/[id].
 */
export function OfferingFlow({ requestId, intercessorId }: { requestId: string; intercessorId: string }) {
  const t = useTranslations("OfferingFlow");
  const locale = useLocale();
  const session = useSession();
  const router = useRouter();
  const authed = session.status === "authenticated";
  const [who, setWho] = useState<PrayerIntercessor | null | undefined>(undefined);
  const [amount, setAmount] = useState<number>(OFFERING_SUGGESTED[1]);
  const [custom, setCustom] = useState("");
  const [message, setMessage] = useState("");
  const [anonymous, setAnonymous] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [waiting, setWaiting] = useState<{ id: string; items: ValidationItem[] } | null>(null);
  const [settled, setSettled] = useState<{ amount: number; channel: string | null; quote: OfferingQuote | null; error: string | null } | null>(null);
  const choice = useChannelChoice();
  const { channel, onQuote } = choice;

  useEffect(() => {
    if (!authed) return;
    let alive = true;
    fetchMyPrayer(requestId)
      .then((r) => alive && setWho(r.intercessors.find((i) => i.id === intercessorId) ?? null))
      .catch(() => alive && setWho(null));
    return () => {
      alive = false;
    };
  }, [authed, requestId, intercessorId]);

  const total = custom ? Number(custom) : amount;
  const lastQuote = settled?.quote ?? null;
  const bounds = lastQuote ? { min: lastQuote.minAmount, max: lastQuote.maxAmount } : null;
  const problem = offeringAmountProblem(total, bounds);
  const symbol = lastQuote?.currencySymbol ?? "FCFA";
  const money = (n: number) => formatAmount(n, symbol, locale);
  const quotable = authed && who?.canOffer === true && (problem === null || problem === "min" || problem === "max");

  useEffect(() => {
    if (!quotable || !Number.isInteger(total) || total <= 0) return;
    const ctl = new AbortController();
    const timer = setTimeout(() => {
      fetchOfferingQuote(requestId, intercessorId, total, ctl.signal, channel)
        .then((q) => {
          if (ctl.signal.aborted) return;
          onQuote(q);
          setSettled({ amount: total, channel, quote: q, error: null });
        })
        .catch((e) => !ctl.signal.aborted && setSettled({ amount: total, channel, quote: null, error: e instanceof ApiError ? e.message : null }));
    }, 350);
    return () => {
      clearTimeout(timer);
      ctl.abort();
    };
  }, [quotable, requestId, intercessorId, total, channel, onQuote]);

  const current = settled?.amount === total && settled.channel === channel ? settled : null;
  const quote = current?.quote && current.quote.price === total ? current.quote : null;
  const quoting = quotable && Number.isInteger(total) && total > 0 && !current;
  const providerFeesByPayer = quote?.providerFeesPaidByPayer === true;

  const submit = async () => {
    if (problem || busy || choice.needsChannel || !who?.canOffer) return;
    setBusy(true);
    setError(null);
    try {
      const o = await createOffering(requestId, { intercessorId, amount: total, message, anonymous, channel });
      if (channel) saveLastPayChannel(channel);
      if (o.paymentUrl) {
        window.location.assign(o.paymentUrl);
        return;
      }
      const items = instructionsOf(o);
      if (!items) throw new Error("no payment url");
      setWaiting({ id: o.id, items });
      setBusy(false);
    } catch (e) {
      setError(e instanceof Error && e.message === "no payment url" ? t("paymentUnavailable") : messageOf(e));
      setBusy(false);
    }
  };

  if (session.status === "unknown") return <div className={styles.card} aria-busy="true" />;
  if (session.status === "guest") {
    return (
      <div className={styles.card}>
        <h1 className={styles.title}>{t("signInTitle")}</h1>
        <Link href={`/connexion?next=${encodeURIComponent(`/offrande/${requestId}/${intercessorId}`)}`} className="btn btn-primary btn-lg">
          {t("signIn")}
        </Link>
      </div>
    );
  }
  if (waiting) {
    return <PaymentWait items={waiting.items} resultHref={`/offrande/retour/${waiting.id}`} poll={() => fetchOffering(waiting.id).then((o) => offeringOutcome(o.status))} />;
  }
  if (who === undefined) return <div className={styles.card} aria-busy="true" />;
  if (!who || !who.canOffer) {
    return (
      <div className={styles.card}>
        <h1 className={styles.title}>{t("unavailableTitle")}</h1>
        <p className="muted">{t("unavailableText")}</p>
        <Link href="/profil/prieres" className="btn btn-primary">
          {t("backToRequests")}
        </Link>
      </div>
    );
  }

  const problemText = problem && (custom || total) ? t(`problem.${problem}`, { min: bounds ? money(bounds.min) : "", max: bounds ? money(bounds.max) : "" }) : null;
  return (
    <form
      className={styles.card}
      onSubmit={(e) => {
        e.preventDefault();
        void submit();
      }}
    >
      <div className={styles.head}>
        <Avatar src={who.photoUrl} name={who.displayName} size={56} />
        <div style={{ minWidth: 0 }}>
          <p className={styles.kicker}>{t("kicker")}</p>
          <h1 className={styles.titleSm}>{t("title", { name: who.displayName })}</h1>
          <p className="muted" style={{ fontSize: 14 }}>
            {t("freeNote")}
          </p>
          {who.offeredTotal ? <p className="muted" style={{ fontSize: 14 }}>{t("alreadyGiven", { amount: money(who.offeredTotal) })}</p> : null}
        </div>
      </div>

      <fieldset className={styles.fieldset}>
        <legend className={styles.legend}>{t("amount")}</legend>
        <div className={styles.chips}>
          {OFFERING_SUGGESTED.map((a) => (
            <button
              key={a}
              type="button"
              className="chip"
              aria-pressed={!custom && amount === a}
              onClick={() => {
                setAmount(a);
                setCustom("");
              }}
            >
              {money(a)}
            </button>
          ))}
        </div>
        <label className={styles.customRow}>
          <span className="sr-only">{t("otherAmount")}</span>
          <input className="input" inputMode="numeric" placeholder={t("otherAmount")} value={custom} onChange={(e) => setCustom(e.target.value.replace(/\D/g, "").slice(0, 8))} />
          <span className="muted">{symbol}</span>
        </label>
      </fieldset>

      {quote ? (
        <div className={styles.quote} aria-live="polite">
          <dl className={styles.receipt} aria-label={t("quoteLabel")}>
            <dt>{t("quoteOffering")}</dt>
            <dd>{money(quote.price)}</dd>
            {!providerFeesByPayer && quote.serviceFee > 0 ? (
              <>
                <dt>{t("quoteFee")}</dt>
                <dd>{money(quote.serviceFee)}</dd>
              </>
            ) : null}
            <dt>
              <strong>{t("quoteTotal")}</strong>
            </dt>
            <dd>
              <strong>{money(providerFeesByPayer ? quote.price : quote.total)}</strong>
            </dd>
          </dl>
          <p className="muted" style={{ fontSize: 13 }}>
            {providerFeesByPayer ? t("providerFeeNote") : quote.serviceFee > 0 ? t("feeExplain", { net: money(quote.net) }) : null}
          </p>
        </div>
      ) : quoting ? (
        <p className="muted" style={{ fontSize: 13 }} aria-busy="true">
          {t("quoteLoading")}
        </p>
      ) : current?.error ? (
        <p className="notice" role="alert">
          {current.error}
        </p>
      ) : null}

      {choice.channels ? <ChannelPicker channels={choice.channels} value={channel} onChange={choice.setChannel} /> : null}

      <label>
        <span className={styles.legend}>{t("message")}</span>
        <textarea className={`input ${styles.textarea}`} value={message} onChange={(e) => setMessage(e.target.value.slice(0, OFFERING_MESSAGE_MAX))} rows={2} />
      </label>
      <label className="muted" style={{ display: "flex", gap: 8, alignItems: "center" }}>
        <input type="checkbox" checked={anonymous} onChange={(e) => setAnonymous(e.target.checked)} />
        {t("anonymous")}
      </label>

      {problemText ? <p className="notice">{problemText}</p> : null}
      {error ? (
        <p className="notice" role="alert">
          {error}
        </p>
      ) : null}
      <button type="submit" className="btn btn-primary btn-lg" disabled={!!problem || busy || choice.needsChannel}>
        <Icon name="handHeart" size={18} /> {busy ? t("redirecting") : Number.isFinite(total) && total > 0 ? t("give", { amount: money(providerFeesByPayer ? total : (quote?.total ?? total)) }) : t("giveNoAmount")}
      </button>
      <p className={styles.secure}>
        <Icon name="lock" size={14} /> {t("secure")}
      </p>
      <button type="button" className="btn btn-ghost" onClick={() => router.back()}>
        {t("cancel")}
      </button>
    </form>
  );
}
