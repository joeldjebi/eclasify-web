"use client";
import { useLocale, useTranslations } from "next-intl";
import Link from "next/link";
import { useEffect, useState } from "react";
import { formatAmount } from "@/lib/format";
import { addDemoSeed } from "@/lib/client/storage";
import type { Translate } from "@/i18n/runtime";
import { amountProblem, demoReference, METHOD_COLORS, sortMethods, type SeedTarget } from "@/lib/seed";
import type { Country } from "@/lib/types";
import { Cover } from "./Cover";
import { Icon } from "./Icon";
import styles from "./SeedFlow.module.css";

/*
 * TODO(FineoPay) : le paiement réel n'est pas encore branché. L'API n'expose aucune route de
 * paiement (module « paiements » en attente de FineoPay). Quand elle existera :
 *   1. créer l'intention de paiement côté API (montant, moyen, enseignement → église bénéficiaire) ;
 *   2. rediriger vers la page web FineoPay (ou attendre la validation USSD / push mobile money) ;
 *   3. interroger l'état du paiement côté API puis afficher le reçu réel.
 * D'ici là, ce parcours est une démonstration (même comportement que l'app mobile) :
 * aucun appel de paiement, aucune donnée bancaire saisie.
 */

type Step = "form" | "pending" | "done";

export function SeedFlow({ target, country }: { target: SeedTarget; country: Country | null }) {
  const tr = useTranslations("SeedFlow");
  const ts = useTranslations("Seed");
  const locale = useLocale();
  const money = (n: number) => formatAmount(n, symbol, locale);
  const symbol = country?.currencySymbol ?? "FCFA";
  const suggested = (country?.suggestedAmounts ?? ["500", "1000", "2000", "5000"]).map(Number).filter((n) => n > 0);
  const methods = sortMethods(country?.paymentMethods ?? []);
  const [amount, setAmount] = useState<number>(suggested[1] ?? suggested[0] ?? 1000);
  const [custom, setCustom] = useState("");
  const [method, setMethod] = useState<string>(methods[0]?.code ?? "");
  const [message, setMessage] = useState("");
  const [step, setStep] = useState<Step>("form");
  const [left, setLeft] = useState(120);
  const [reference, setReference] = useState("");

  const total = custom ? Number(custom) : amount;
  const problem = amountProblem(total, country, ts as unknown as Translate, symbol, locale);
  const methodName = methods.find((m) => m.code === method)?.name ?? tr("mobileMoney");
  const org = { name: target.orgName };

  useEffect(() => {
    if (step !== "pending" || left <= 0) return;
    const t = setTimeout(() => setLeft((l) => l - 1), 1000);
    return () => clearTimeout(t);
  }, [step, left]);

  const confirmDemo = () => {
    const ref = demoReference();
    setReference(ref);
    addDemoSeed({ reference: ref, title: target.title, orgName: org.name, amount: total, symbol, method: methodName, at: new Date().toISOString() });
    setStep("done");
  };

  if (step === "done") {
    return (
      <div className={styles.card}>
        <span className={styles.okIcon}>
          <Icon name="check" size={34} />
        </span>
        <h1 className={styles.title}>{tr("doneTitle")}</h1>
        <p className="muted">{tr("blessing")}</p>
        <dl className={styles.receipt}>
          <dt>{tr("amount")}</dt>
          <dd>{money(total)}</dd>
          <dt>{tr("beneficiary")}</dt>
          <dd>{org.name}</dd>
          <dt>{tr("for")}</dt>
          <dd>{target.title}</dd>
          <dt>{tr("method")}</dt>
          <dd>{methodName}</dd>
          <dt>{tr("reference")}</dt>
          <dd>{reference}</dd>
        </dl>
        <p className={styles.demo}>{tr("demoDone")}</p>
        <Link href={target.backHref} className="btn btn-primary btn-lg">
          {ts(target.backLabel)}
        </Link>
      </div>
    );
  }

  if (step === "pending") {
    const mm = String(Math.floor(left / 60));
    const ss = String(left % 60).padStart(2, "0");
    return (
      <div className={styles.card}>
        <p className={styles.kicker}>{tr("stepKicker")}</p>
        <h1 className={styles.title}>{tr("validateTitle")}</h1>
        <p className="muted">
          {tr("summary", { amount: money(total), org: org.name, method: methodName })}
        </p>
        <ol className={styles.steps}>
          <li data-state="done">
            <Icon name="check" size={16} /> {tr("requestSent", { method: methodName })}
          </li>
          <li data-state="current">
            <Icon name="phone" size={16} /> {tr("confirmCode")}
          </li>
          <li data-state="todo">
            <Icon name="comment" size={16} /> {tr("smsReceipt")}
          </li>
        </ol>
        <p className={styles.timer} aria-live="polite">
          {left > 0 ? tr("waiting", { time: `${mm}:${ss}` }) : tr("expired")}
        </p>
        <button type="button" className="btn btn-primary btn-lg" onClick={confirmDemo}>
          {tr("simulate")}
        </button>
        <button type="button" className="btn btn-soft" onClick={() => setLeft(120)}>
          {tr("resend")}
        </button>
        <button type="button" className="btn btn-ghost" onClick={() => setStep("form")}>
          {tr("cancel")}
        </button>
        <p className={styles.demo}>{tr("demoPending")}</p>
      </div>
    );
  }

  return (
    <form
      className={styles.card}
      onSubmit={(e) => {
        e.preventDefault();
        if (problem || !method) return;
        setLeft(120);
        setStep("pending");
      }}
    >
      <div className={styles.head}>
        <div style={{ width: 64, flex: "none" }}>
          <Cover src={target.coverUrl} title={target.title} />
        </div>
        <div style={{ minWidth: 0 }}>
          <p className={styles.kicker}>{ts(target.kicker)}</p>
          <h1 className={styles.titleSm}>{target.title}</h1>
          <p className="muted" style={{ fontSize: 14 }}>
            {tr("beneficiaryOf", { org: org.name })}
          </p>
        </div>
      </div>

      <fieldset className={styles.fieldset}>
        <legend className={styles.legend}>{tr("amount")}</legend>
        <div className={styles.chips}>
          {suggested.map((a) => (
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
          <span className="sr-only">{tr("otherAmount")}</span>
          <input
            className="input"
            inputMode="numeric"
            placeholder={tr("otherAmount")}
            value={custom}
            onChange={(e) => setCustom(e.target.value.replace(/\D/g, "").slice(0, 8))}
          />
          <span className="muted">{symbol}</span>
        </label>
      </fieldset>

      <fieldset className={styles.fieldset}>
        <legend className={styles.legend}>{tr("paymentMethod")}</legend>
        {methods.length === 0 ? (
          <p className="muted">{tr("methodsSoon")}</p>
        ) : (
          <div className={styles.methods} role="radiogroup" aria-label={tr("paymentMethod")}>
            {methods.map((m) => (
              <button key={m.code} type="button" role="radio" aria-checked={method === m.code} className={styles.method} onClick={() => setMethod(m.code)}>
                <span className={styles.dot} style={{ background: METHOD_COLORS[m.code] ?? "var(--label3)" }} aria-hidden="true">
                  {m.type === "CARD" ? <Icon name="lock" size={14} /> : null}
                </span>
                {m.name}
                {method === m.code ? <Icon name="check" size={18} className="accent-text" /> : null}
              </button>
            ))}
          </div>
        )}
      </fieldset>

      <label>
        <span className={styles.legend}>{tr("wordForPreacher")}</span>
        <textarea className={`input ${styles.textarea}`} value={message} onChange={(e) => setMessage(e.target.value.slice(0, 280))} rows={2} />
      </label>

      {problem && (custom || total) ? <p className="notice">{problem}</p> : null}
      <button type="submit" className="btn btn-primary btn-lg" disabled={!!problem || !method}>
        <Icon name="seed" size={18} /> {Number.isFinite(total) && total > 0 ? tr("sowAmount", { amount: money(total) }) : tr("sow")}
      </button>
      <p className={styles.secure}>
        <Icon name="lock" size={14} /> {tr("secure")}
      </p>
    </form>
  );
}
