"use client";
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { messageOf } from "@/lib/errors";
import { formatAmount } from "@/lib/format";
import { fetchWithdrawQuote, requestWithdrawal } from "@/lib/client/offering";
import { toast } from "@/lib/client/toast";
import { validateWithdraw, type Wallet, type WithdrawForm as Form, type WithdrawalView, type WithdrawQuote } from "@/lib/offering";
import styles from "../prayer/Prayer.module.css";

const OPERATORS = ["Orange Money", "MTN MoMo", "Moov Money", "Wave"];

/** Demande de retrait Mobile Money : montant, numéro avec indicatif, opérateur, devis des frais, confirmation. */
export function WithdrawForm({ wallet, onDone, onCancel }: { wallet: Wallet; onDone: (w: WithdrawalView) => void; onCancel: () => void }) {
  const t = useTranslations("Intercession.wallet.withdraw");
  const locale = useLocale();
  const money = (n: number) => formatAmount(n, wallet.currencySymbol, locale);
  const [form, setForm] = useState<Form>({ amount: "", phone: "", operator: "" });
  const [quote, setQuote] = useState<{ amount: number; q: WithdrawQuote } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const patch = (next: Partial<Form>) => setForm((f) => ({ ...f, ...next }));
  const amount = Number(form.amount);
  const amountOk = Number.isInteger(amount) && amount >= wallet.minWithdrawalAmount && amount <= wallet.available;

  useEffect(() => {
    if (!amountOk) return;
    const ctl = new AbortController();
    const timer = setTimeout(() => {
      fetchWithdrawQuote(amount, ctl.signal)
        .then((q) => !ctl.signal.aborted && setQuote({ amount, q }))
        .catch(() => undefined);
    }, 350);
    return () => {
      clearTimeout(timer);
      ctl.abort();
    };
  }, [amountOk, amount]);
  const q = quote && quote.amount === amount && amountOk ? quote.q : null;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    const problem = validateWithdraw(form, wallet);
    if (problem) {
      setError(t(`errors.${problem}`, { min: money(wallet.minWithdrawalAmount), max: money(wallet.available) }));
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const w = await requestWithdrawal(form);
      toast(t("done"));
      onDone(w);
    } catch (err) {
      setError(messageOf(err));
      setBusy(false);
    }
  };

  return (
    <form className={styles.form} onSubmit={submit} noValidate>
      <h3 className={styles.dialogHead}>{t("title")}</h3>
      <p className={styles.hint}>{t("manual")}</p>
      <div className={styles.field}>
        <label className={styles.label} htmlFor="ret-montant">
          {t("amount", { symbol: wallet.currencySymbol })}
        </label>
        <input id="ret-montant" className="input" inputMode="numeric" value={form.amount} onChange={(e) => patch({ amount: e.target.value.replace(/\D/g, "").slice(0, 9) })} />
        <span className={styles.hint}>{t("limits", { min: money(wallet.minWithdrawalAmount), max: money(wallet.available) })}</span>
      </div>
      {q ? (
        <dl className={styles.receipt} aria-label={t("quote")} style={{ display: "grid", gridTemplateColumns: "1fr auto", gap: 4 }}>
          <dt>{t("fee", { rate: q.feeRate })}</dt>
          <dd>{money(q.fee)}</dd>
          <dt>
            <strong>{t("net")}</strong>
          </dt>
          <dd>
            <strong>{money(q.net)}</strong>
          </dd>
        </dl>
      ) : null}
      <div className={styles.field}>
        <label className={styles.label} htmlFor="ret-tel">
          {t("phone")}
        </label>
        <input id="ret-tel" className="input" type="tel" inputMode="tel" placeholder="+225…" value={form.phone} onChange={(e) => patch({ phone: e.target.value })} />
        <span className={styles.hint}>{t("phoneHint")}</span>
      </div>
      <div className={styles.field}>
        <label className={styles.label} htmlFor="ret-op">
          {t("operator")}
        </label>
        <input id="ret-op" className="input" list="ret-ops" value={form.operator} onChange={(e) => patch({ operator: e.target.value })} />
        <datalist id="ret-ops">
          {OPERATORS.map((o) => (
            <option key={o} value={o} />
          ))}
        </datalist>
      </div>
      {error ? (
        <p className={styles.error} role="alert">
          {error}
        </p>
      ) : null}
      <div className={styles.actions}>
        <button type="submit" className="btn btn-primary" disabled={busy}>
          {busy ? t("sending") : t("confirm")}
        </button>
        <button type="button" className="btn btn-ghost" onClick={onCancel}>
          {t("cancel")}
        </button>
      </div>
    </form>
  );
}
