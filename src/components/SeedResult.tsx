"use client";
import { useLocale, useTranslations } from "next-intl";
import Link from "next/link";
import { useEffect, useState } from "react";
import { messageOf } from "@/lib/errors";
import { formatAmount, formatDate } from "@/lib/format";
import { useSession } from "@/lib/client/hooks";
import { fetchSeed } from "@/lib/client/seeds";
import { SEED_POLL_MAX, SEED_POLL_MS, seedOutcome, seedPaid, type SeedView } from "@/lib/seed";
import { Icon } from "./Icon";
import styles from "./SeedFlow.module.css";

/** Adresse pour réessayer : la page de semence de la même cible. */
export function retryHref(seed: SeedView): string {
  if (seed.target.type === "TEACHING") return `/semer/${seed.target.id}`;
  if (seed.target.type === "LIVE") return `/live/${seed.target.id}/semer`;
  return "/accueil";
}

/**
 * Page de retour du paiement : interroge le statut toutes les 3 s tant qu'il est en attente
 * (le callback de FineoPay peut arriver après le retour du navigateur).
 * Ouverte depuis l'app (`?from=app`), elle renvoie seulement vers l'app, qui interroge elle-même le statut.
 */
export function SeedResult({ id, fromApp }: { id: string; fromApp: boolean }) {
  return fromApp ? <BackToApp id={id} /> : <WebResult id={id} />;
}

function BackToApp({ id }: { id: string }) {
  const t = useTranslations("SeedResult");
  const link = `eclesify://app/seed-return/${id}`;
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
  const t = useTranslations("SeedResult");
  const ts = useTranslations("Seed");
  const locale = useLocale();
  const session = useSession();
  const [seed, setSeed] = useState<SeedView | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [gaveUp, setGaveUp] = useState(false);
  const [round, setRound] = useState(0);
  const authenticated = session.status === "authenticated";

  // Une lecture tout de suite, puis une toutes les 3 s tant que le paiement est en attente (ou injoignable)
  useEffect(() => {
    if (!authenticated) return;
    let stop = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const pause = (ms: number) => new Promise<void>((resolve) => (timer = setTimeout(resolve, ms)));
    void (async () => {
      for (let i = 0; i < SEED_POLL_MAX && !stop; i++) {
        try {
          const s = await fetchSeed(id);
          if (stop) return;
          setSeed(s);
          setError(null);
          if (seedOutcome(s.status) !== "pending") return;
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

  if (session.status === "unknown") {
    return (
      <div className={styles.card} aria-busy="true">
        <p className="muted">{t("checking")}</p>
      </div>
    );
  }
  if (session.status === "guest") {
    return (
      <div className={styles.card}>
        <h1 className={styles.title}>{t("signInTitle")}</h1>
        <p className="muted">{t("signInText")}</p>
        <Link href={`/connexion?next=${encodeURIComponent(`/semer/retour/${id}`)}`} className="btn btn-primary btn-lg">
          {t("signIn")}
        </Link>
      </div>
    );
  }

  const outcome = seed ? seedOutcome(seed.status) : "pending";

  if (outcome === "success" && seed) {
    const r = seed.receipt;
    const fee = r?.serviceFee ?? seed.serviceFee ?? 0;
    const price = r?.price ?? seed.price ?? seed.amount;
    const paid = r?.amount ?? seedPaid(seed);
    const rows: [string, string][] = [
      ...(fee > 0
        ? ([
            [t("price"), formatAmount(price, seed.currencySymbol, locale)],
            [t("serviceFee"), formatAmount(fee, seed.currencySymbol, locale)],
            [t("totalPaid"), formatAmount(paid, seed.currencySymbol, locale)],
          ] as [string, string][])
        : ([[t("amount"), formatAmount(paid, seed.currencySymbol, locale)]] as [string, string][])),
      [t("church"), seed.organization.name],
      [t("for"), seed.target.title],
      [t("date"), formatDate(r?.issuedAt ?? seed.paidAt ?? seed.createdAt, locale, { hour: "2-digit", minute: "2-digit" })],
      [t("receiptNumber"), r?.number ?? seed.reference],
    ];
    return (
      <div className={styles.card}>
        <span className={styles.okIcon}>
          <Icon name="check" size={34} />
        </span>
        <h1 className={styles.title}>{t("successTitle")}</h1>
        <p className="muted">{t("blessing")}</p>
        <dl className={styles.receipt} aria-label={t("receipt")}>
          {rows.map(([k, v]) => (
            <div key={k} style={{ display: "contents" }}>
              <dt>{k}</dt>
              <dd>{v}</dd>
            </div>
          ))}
        </dl>
        <p className="muted" style={{ fontSize: 14 }}>
          {t("emailNote")}
        </p>
        <Link href="/bibliotheque?onglet=semences" className="btn btn-primary btn-lg">
          {t("mySeeds")}
        </Link>
        <Link href={seed.target.type === "TEACHING" ? `/t/${seed.target.id}` : "/accueil"} className="btn btn-soft">
          {ts("backTeaching")}
        </Link>
      </div>
    );
  }

  if (outcome === "failed" && seed) {
    return (
      <div className={styles.card}>
        <h1 className={styles.title}>{t("failedTitle")}</h1>
        <p className="muted">{seed.status === "EXPIRED" ? t("expiredText") : t("failedText")}</p>
        <Link href={retryHref(seed)} className="btn btn-primary btn-lg">
          {t("retry")}
        </Link>
        <Link href="/accueil" className="btn btn-ghost">
          {t("home")}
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
        <button type="button" className="btn btn-primary btn-lg" onClick={() => {
            setGaveUp(false);
            setRound((n) => n + 1);
          }}>
          {t("checkAgain")}
        </button>
      ) : null}
      <Link href="/bibliotheque?onglet=semences" className="btn btn-ghost">
        {t("mySeeds")}
      </Link>
    </div>
  );
}
