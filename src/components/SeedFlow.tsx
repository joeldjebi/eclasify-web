"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { formatAmount } from "@/lib/format";
import { addDemoSeed } from "@/lib/client/storage";
import { amountProblem, demoReference, METHOD_COLORS, sortMethods } from "@/lib/seed";
import type { Country, Teaching } from "@/lib/types";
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

export function SeedFlow({ teaching, country }: { teaching: Teaching; country: Country | null }) {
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
  const problem = amountProblem(total, country, symbol);
  const methodName = methods.find((m) => m.code === method)?.name ?? "Mobile money";
  const org = teaching.branch.organization;

  useEffect(() => {
    if (step !== "pending" || left <= 0) return;
    const t = setTimeout(() => setLeft((l) => l - 1), 1000);
    return () => clearTimeout(t);
  }, [step, left]);

  const confirmDemo = () => {
    const ref = demoReference();
    setReference(ref);
    addDemoSeed({ reference: ref, title: teaching.title, orgName: org.name, amount: total, symbol, method: methodName, at: new Date().toISOString() });
    setStep("done");
  };

  if (step === "done") {
    return (
      <div className={styles.card}>
        <span className={styles.okIcon}>
          <Icon name="check" size={34} />
        </span>
        <h1 className={styles.title}>Merci, votre semence est reçue</h1>
        <p className="muted">Que Dieu vous bénisse.</p>
        <dl className={styles.receipt}>
          <dt>Montant</dt>
          <dd>{formatAmount(total, symbol)}</dd>
          <dt>Bénéficiaire</dt>
          <dd>{org.name}</dd>
          <dt>Pour</dt>
          <dd>{teaching.title}</dd>
          <dt>Moyen</dt>
          <dd>{methodName}</dd>
          <dt>Référence</dt>
          <dd>{reference}</dd>
        </dl>
        <p className={styles.demo}>Démonstration : aucun paiement réel n&apos;a été effectué.</p>
        <Link href={`/t/${teaching.id}`} className="btn btn-primary btn-lg">
          Reprendre l&apos;écoute
        </Link>
      </div>
    );
  }

  if (step === "pending") {
    const mm = String(Math.floor(left / 60));
    const ss = String(left % 60).padStart(2, "0");
    return (
      <div className={styles.card}>
        <p className={styles.kicker}>Semence · Étape 2 sur 2</p>
        <h1 className={styles.title}>Validez le paiement sur votre téléphone</h1>
        <p className="muted">
          {formatAmount(total, symbol)} pour {org.name}, via {methodName}.
        </p>
        <ol className={styles.steps}>
          <li data-state="done">
            <Icon name="check" size={16} /> Demande envoyée à {methodName}
          </li>
          <li data-state="current">
            <Icon name="phone" size={16} /> Confirmez avec votre code secret
          </li>
          <li data-state="todo">
            <Icon name="comment" size={16} /> Reçu envoyé par SMS
          </li>
        </ol>
        <p className={styles.timer} aria-live="polite">
          {left > 0 ? `En attente de votre validation · ${mm}:${ss}` : "La demande a expiré. Aucun montant n'a été débité."}
        </p>
        <button type="button" className="btn btn-primary btn-lg" onClick={confirmDemo}>
          Simuler la confirmation du paiement
        </button>
        <button type="button" className="btn btn-soft" onClick={() => setLeft(120)}>
          Je n&apos;ai rien reçu : renvoyer la demande
        </button>
        <button type="button" className="btn btn-ghost" onClick={() => setStep("form")}>
          Annuler
        </button>
        <p className={styles.demo}>Démonstration : aucun paiement réel. Le paiement sécurisé FineoPay arrive bientôt.</p>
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
          <Cover src={teaching.coverUrl} title={teaching.title} />
        </div>
        <div style={{ minWidth: 0 }}>
          <p className={styles.kicker}>Semer pour ce message</p>
          <h1 className={styles.titleSm}>{teaching.title}</h1>
          <p className="muted" style={{ fontSize: 14 }}>
            Au bénéfice de {org.name}
          </p>
        </div>
      </div>

      <fieldset className={styles.fieldset}>
        <legend className={styles.legend}>Montant</legend>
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
              {formatAmount(a, symbol)}
            </button>
          ))}
        </div>
        <label className={styles.customRow}>
          <span className="sr-only">Autre montant</span>
          <input
            className="input"
            inputMode="numeric"
            placeholder="Autre montant"
            value={custom}
            onChange={(e) => setCustom(e.target.value.replace(/\D/g, "").slice(0, 8))}
          />
          <span className="muted">{symbol}</span>
        </label>
      </fieldset>

      <fieldset className={styles.fieldset}>
        <legend className={styles.legend}>Moyen de paiement</legend>
        {methods.length === 0 ? (
          <p className="muted">Les moyens de paiement seront bientôt disponibles.</p>
        ) : (
          <div className={styles.methods} role="radiogroup" aria-label="Moyen de paiement">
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
        <span className={styles.legend}>Un mot pour le prédicateur (facultatif)</span>
        <textarea className={`input ${styles.textarea}`} value={message} onChange={(e) => setMessage(e.target.value.slice(0, 280))} rows={2} />
      </label>

      {problem && (custom || total) ? <p className="notice">{problem}</p> : null}
      <button type="submit" className="btn btn-primary btn-lg" disabled={!!problem || !method}>
        <Icon name="seed" size={18} /> Semer {Number.isFinite(total) && total > 0 ? formatAmount(total, symbol) : ""}
      </button>
      <p className={styles.secure}>
        <Icon name="lock" size={14} /> Paiement sécurisé par FineoPay
      </p>
    </form>
  );
}
