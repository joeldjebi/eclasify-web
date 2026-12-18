"use client";
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { messageOf } from "@/lib/errors";
import { formatAmount, formatDate } from "@/lib/format";
import { useSession } from "@/lib/client/hooks";
import { fetchOffering } from "@/lib/client/offering";
import { offeringOutcome, type Offering } from "@/lib/offering";
import { SEED_POLL_MAX, SEED_POLL_MS } from "@/lib/seed";
import { Icon } from "../Icon";
import styles from "../SeedFlow.module.css";

/** Retour de la page de paiement : interroge le statut de l'offrande (ou renvoie vers l'app avec `?from=app`). */
export function OfferingResult({ id, fromApp }: { id: string; fromApp: boolean }) {
  return fromApp ? <BackToApp id={id} /> : <WebResult id={id} />;
}

function BackToApp({ id }: { id: string }) {
  const t = useTranslations("OfferingResult");
  const link = `eclesify://app/offering-return/${id}`;
  useEffect(() => {
    const timer = setTimeout(() => window.location.assign(link), 600);
    return () => clearTimeout(timer);
  }, [link]);
  return (
    <div className={styles.card}>
      <h1 className={styles.title}>{t("appTitle")}</h1>
      <p className="muted">{t("appText")}</p>
      <a href={link} className="btn btn-primary btn-lg">
        {t("openApp")}
      </a>
    </div>
  );
}

function WebResult({ id }: { id: string }) {
  const t = useTranslations("OfferingResult");
  const locale = useLocale();
  const session = useSession();
  const [offering, setOffering] = useState<Offering | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [gaveUp, setGaveUp] = useState(false);
  const [round, setRound] = useState(0);
  const authenticated = session.status === "authenticated";

  useEffect(() => {
    if (!authenticated) return;
    let stop = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const pause = (ms: number) => new Promise<void>((resolve) => (timer = setTimeout(resolve, ms)));
    void (async () => {
      for (let i = 0; i < SEED_POLL_MAX && !stop; i++) {
        try {
          const o = await fetchOffering(id);
          if (stop) return;
          setOffering(o);
          setError(null);
          if (offeringOutcome(o.status) !== "pending") return;
        } catch (e) {
          if (stop) return;
          setError(messageOf(e));
        }
        await pause(SEED_POLL_MS);
      }
      if (!stop) setGaveUp(true);
    })();
    return () => {
      stop = true;
      if (timer) clearTimeout(timer);
    };
  }, [authenticated, id, round]);

  if (session.status === "unknown") return <div className={styles.card} aria-busy="true" />;
  if (session.status === "guest") {
    return (
      <div className={styles.card}>
        <h1 className={styles.title}>{t("signInTitle")}</h1>
        <Link href={`/connexion?next=${encodeURIComponent(`/offrande/retour/${id}`)}`} className="btn btn-primary btn-lg">
          {t("signIn")}
        </Link>
      </div>
    );
  }
  const outcome = offering ? offeringOutcome(offering.status) : "pending";

  if (outcome === "success" && offering) {
    const money = (n: number) => formatAmount(n, offering.currencySymbol, locale);
    const rows: [string, string][] = [
      ...(offering.serviceFee > 0
        ? ([
            [t("amount"), money(offering.amount)],
            [t("serviceFee"), money(offering.serviceFee)],
            [t("totalPaid"), money(offering.total)],
          ] as [string, string][])
        : ([[t("amount"), money(offering.amount)]] as [string, string][])),
      [t("to"), offering.intercessor.displayName],
      [t("date"), formatDate(offering.paidAt ?? offering.createdAt, locale, { hour: "2-digit", minute: "2-digit" })],
      [t("reference"), offering.receiptNumber ?? offering.reference],
    ];
    return (
      <div className={styles.card}>
        <span className={styles.okIcon}>
          <Icon name="check" size={34} />
        </span>
        <h1 className={styles.title}>{t("successTitle")}</h1>
        <p className="muted">{t("thanks", { name: offering.intercessor.displayName })}</p>
        <dl className={styles.receipt} aria-label={t("receipt")}>
          {rows.map(([k, v]) => (
            <div key={k} style={{ display: "contents" }}>
              <dt>{k}</dt>
              <dd>{v}</dd>
            </div>
          ))}
        </dl>
        <Link href="/profil/offrandes" className="btn btn-primary btn-lg">
          {t("mine")}
        </Link>
        <Link href="/profil/prieres" className="btn btn-soft">
          {t("backToRequests")}
        </Link>
      </div>
    );
  }
  if (outcome === "failed" && offering) {
    return (
      <div className={styles.card}>
        <h1 className={styles.title}>{t("failedTitle")}</h1>
        <p className="muted">{offering.status === "EXPIRED" ? t("expiredText") : t("failedText")}</p>
        {offering.prayerRequestId ? (
          <Link href={`/offrande/${offering.prayerRequestId}/${offering.intercessor.id}`} className="btn btn-primary btn-lg">
            {t("retry")}
          </Link>
        ) : null}
        <Link href="/profil/prieres" className="btn btn-ghost">
          {t("backToRequests")}
        </Link>
      </div>
    );
  }
  return (
    <div className={styles.card} aria-busy={!gaveUp}>
      <p className={styles.kicker}>{t("pendingKicker")}</p>
      <h1 className={styles.title}>{gaveUp ? t("slowTitle") : t("pendingTitle")}</h1>
      <p className="muted" aria-live="polite">
        {gaveUp ? t("slowText") : t("pendingText")}
      </p>
      {error ? (
        <p className="notice" role="alert">
          {error}
        </p>
      ) : null}
      {gaveUp ? (
        <button
          type="button"
          className="btn btn-primary btn-lg"
          onClick={() => {
            setGaveUp(false);
            setRound((n) => n + 1);
          }}
        >
          {t("checkAgain")}
        </button>
      ) : null}
      <Link href="/profil/offrandes" className="btn btn-ghost">
        {t("mine")}
      </Link>
    </div>
  );
}
