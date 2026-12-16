"use client";
import { useLocale, useTranslations } from "next-intl";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import { formatAmount } from "@/lib/format";
import { messageOf } from "@/lib/errors";
import { useSession } from "@/lib/client/hooks";
import { createSeed } from "@/lib/client/seeds";
import type { Translate } from "@/i18n/runtime";
import { amountBounds, amountProblem, type SeedTarget } from "@/lib/seed";
import type { Country } from "@/lib/types";
import { Cover } from "./Cover";
import { Icon } from "./Icon";
import styles from "./SeedFlow.module.css";

/**
 * Semer : le fidèle choisit le montant, « Semer » crée le paiement côté API puis l'envoie sur la page
 * sécurisée de FineoPay (mobile money ou carte, choisis là-bas). Aucune donnée de paiement ne passe
 * par ce site. Le retour se fait sur /semer/retour/[id], qui interroge le statut.
 */
export function SeedFlow({ target, country }: { target: SeedTarget; country: Country | null }) {
  const tr = useTranslations("SeedFlow");
  const ts = useTranslations("Seed");
  const locale = useLocale();
  const session = useSession();
  const router = useRouter();
  const pathname = usePathname();
  const symbol = country?.currencySymbol ?? "FCFA";
  const money = (n: number) => formatAmount(n, symbol, locale);
  // Seuls les montants compris dans les limites du pays (fixées par le Super Admin) sont proposés
  const bounds = amountBounds(country);
  const inRange = (country?.suggestedAmounts ?? ["500", "1000", "2000", "5000"])
    .map(Number)
    .filter((n) => n > 0 && n >= bounds.min && n <= bounds.max);
  const suggested = inRange.length ? inRange : [bounds.min];
  const [amount, setAmount] = useState<number>(suggested[1] ?? suggested[0] ?? 1000);
  const [custom, setCustom] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const total = custom ? Number(custom) : amount;
  const problem = amountProblem(total, country, ts as unknown as Translate, symbol, locale);

  const submit = async () => {
    if (problem || busy) return;
    if (session.status !== "authenticated") {
      router.push(`/connexion?next=${encodeURIComponent(pathname)}`);
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const seed = await createSeed(target, total, message);
      if (!seed.paymentUrl) throw new Error("no payment url");
      window.location.assign(seed.paymentUrl);
    } catch (e) {
      setError(e instanceof Error && e.message === "no payment url" ? tr("paymentUnavailable") : messageOf(e));
      setBusy(false);
    }
  };

  return (
    <form
      className={styles.card}
      onSubmit={(e) => {
        e.preventDefault();
        void submit();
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
            {tr("beneficiaryOf", { org: target.orgName })}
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

      <p className="muted" style={{ fontSize: 14 }}>
        {tr("methodsAtFineopay")}
      </p>

      <label>
        <span className={styles.legend}>{tr("wordForPreacher")}</span>
        <textarea className={`input ${styles.textarea}`} value={message} onChange={(e) => setMessage(e.target.value.slice(0, 280))} rows={2} />
      </label>

      {problem && (custom || total) ? <p className="notice">{problem}</p> : null}
      {error ? (
        <p className="notice" role="alert">
          {error}
        </p>
      ) : null}
      {session.status === "guest" ? <p className="muted" style={{ fontSize: 14 }}>{tr("signInFirst")}</p> : null}
      <button type="submit" className="btn btn-primary btn-lg" disabled={!!problem || busy}>
        <Icon name="seed" size={18} />{" "}
        {busy ? tr("redirecting") : Number.isFinite(total) && total > 0 ? tr("sowAmount", { amount: money(total) }) : tr("sow")}
      </button>
      <p className={styles.secure}>
        <Icon name="lock" size={14} /> {tr("secure")}
      </p>
    </form>
  );
}
