"use client";
import { useLocale, useTranslations } from "next-intl";
import { useCallback, useEffect, useState } from "react";
import { messageOf } from "@/lib/errors";
import { formatAmount, formatDate } from "@/lib/format";
import { cancelWithdrawal, fetchWallet } from "@/lib/client/offering";
import { toast } from "@/lib/client/toast";
import type { Kyc, Wallet } from "@/lib/offering";
import styles from "../prayer/Prayer.module.css";
import { KycForm } from "./KycForm";
import { WithdrawForm } from "./WithdrawForm";

const BLOCKS = ["NOT_VERIFIED", "KYC_REQUIRED", "KYC_PENDING", "KYC_REJECTED"] as const;
const isBlock = (b: unknown): b is (typeof BLOCKS)[number] => (BLOCKS as readonly unknown[]).includes(b);

/** « Mon portefeuille » : solde, offrandes reçues, identité, retraits (validés manuellement par Eclesify). */
export function WalletPanel() {
  const t = useTranslations("Intercession.wallet");
  const locale = useLocale() === "en" ? "en" : "fr";
  const [wallet, setWallet] = useState<Wallet | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [more, setMore] = useState(false);
  const [mode, setMode] = useState<"kyc" | "withdraw" | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      setWallet(await fetchWallet(null));
      setError(null);
    } catch (e) {
      setError(messageOf(e));
    }
  }, []);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- chargement initial du portefeuille
    void load();
  }, [load]);

  if (error) {
    return (
      <p className={styles.error} role="alert">
        {error}
      </p>
    );
  }
  if (!wallet) return <div aria-busy="true" />;
  const money = (n: number) => formatAmount(n, wallet.currencySymbol, locale);
  const kyc = wallet.kycStatus;

  const loadMore = async () => {
    if (!wallet.offerings.nextCursor || more) return;
    setMore(true);
    try {
      const next = await fetchWallet(wallet.offerings.nextCursor);
      setWallet({ ...wallet, offerings: { items: [...wallet.offerings.items, ...next.offerings.items], nextCursor: next.offerings.nextCursor } });
    } catch (e) {
      toast(messageOf(e));
    } finally {
      setMore(false);
    }
  };
  const blockText = wallet.hasActiveWithdrawal ? t("withdraw.active") : isBlock(wallet.withdrawBlock) ? t(`withdraw.blocks.${wallet.withdrawBlock}`) : t("withdraw.blocks.OTHER");

  return (
    <div className={styles.section}>
      <section className={styles.request} aria-label={t("balanceTitle")}>
        <dl style={{ display: "grid", gridTemplateColumns: "1fr auto", gap: 6 }}>
          <dt>{t("balance")}</dt>
          <dd>
            <strong>{money(wallet.balance)}</strong>
          </dd>
          <dt>{t("available")}</dt>
          <dd>{money(wallet.available)}</dd>
          <dt>{t("pending")}</dt>
          <dd>{money(wallet.pending)}</dd>
          <dt>{t("totalReceived")}</dt>
          <dd>{money(wallet.totalReceived)}</dd>
        </dl>
      </section>

      <section className={styles.request} aria-label={t("kyc.heading")}>
        <h2 className={styles.label}>{t("kyc.heading")}</h2>
        {mode === "kyc" ? (
          <KycForm
            onCancel={() => setMode(null)}
            onDone={(k: Kyc) => {
              setWallet({ ...wallet, kycStatus: k.status, kycNote: k.note ?? null });
              setMode(null);
            }}
          />
        ) : (
          <>
            <p className={styles.progress}>{kyc ? t(`kyc.status.${kyc}`) : t("kyc.status.NONE")}</p>
            {kyc === "REJECTED" && wallet.kycNote ? <p className={styles.note}>{t("kyc.reason", { reason: wallet.kycNote })}</p> : null}
            {kyc !== "VERIFIED" && kyc !== "PENDING" ? (
              <div className={styles.actions}>
                <button type="button" className="btn btn-soft btn-sm" onClick={() => setMode("kyc")}>
                  {t("kyc.start")}
                </button>
              </div>
            ) : null}
          </>
        )}
      </section>

      <section className={styles.request} aria-label={t("withdraw.heading")}>
        <h2 className={styles.label}>{t("withdraw.heading")}</h2>
        {mode === "withdraw" ? (
          <WithdrawForm
            wallet={wallet}
            onCancel={() => setMode(null)}
            onDone={() => {
              setMode(null);
              void load();
            }}
          />
        ) : (
          <>
            <p className={styles.note}>{t("withdraw.manual")}</p>
            {wallet.canWithdraw && !wallet.hasActiveWithdrawal ? (
              <div className={styles.actions}>
                <button type="button" className="btn btn-primary btn-sm" onClick={() => setMode("withdraw")}>
                  {t("withdraw.start")}
                </button>
              </div>
            ) : (
              <p className={styles.progress}>{blockText}</p>
            )}
          </>
        )}
        {wallet.withdrawals.length > 0 ? (
          <ul className={styles.prayList}>
            {wallet.withdrawals.map((w) => (
              <li key={w.id} className={styles.pray}>
                <div className={styles.prayBody}>
                  <div className={styles.badges}>
                    <strong>{money(w.amount)}</strong>
                    <span className={`${styles.badge} ${w.status === "PAID" ? styles.badgeGreen : ""}`}>{t(`withdraw.status.${w.status}`)}</span>
                    <span className="faint" style={{ fontSize: 13 }}>
                      {formatDate(w.createdAt, locale)}
                    </span>
                  </div>
                  <span className={styles.note}>
                    {w.operator} · {w.destination} · {t("withdraw.netAmount", { amount: money(w.netAmount) })}
                  </span>
                  {w.reason ? <span className={styles.note}>{t("withdraw.reason", { reason: w.reason })}</span> : null}
                  {w.status === "REQUESTED" ? (
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm"
                      style={{ alignSelf: "flex-start" }}
                      disabled={busy}
                      onClick={async () => {
                        setBusy(true);
                        try {
                          await cancelWithdrawal(w.id);
                          toast(t("withdraw.cancelled"));
                          await load();
                        } catch (e) {
                          toast(messageOf(e));
                        } finally {
                          setBusy(false);
                        }
                      }}
                    >
                      {t("withdraw.cancel")}
                    </button>
                  ) : null}
                </div>
              </li>
            ))}
          </ul>
        ) : null}
      </section>

      <section className={styles.section} aria-label={t("offerings.heading")}>
        <h2 className={styles.label}>{t("offerings.heading")}</h2>
        {wallet.offerings.items.length === 0 ? (
          <p className={styles.note}>{t("offerings.empty")}</p>
        ) : (
          <div className={styles.feed}>
            {wallet.offerings.items.map((o) => (
              <article key={o.id} className={styles.request}>
                <div className={styles.badges}>
                  <strong>{money(o.amount)}</strong>
                  <span className="faint" style={{ fontSize: 13 }}>
                    {formatDate(o.date, locale)} · {o.from}
                  </span>
                </div>
                {o.message ? <p className={styles.quote}>« {o.message} »</p> : null}
                <p className={styles.note}>{o.subject.removed ? t("offerings.removed") : o.subject.need ? t("offerings.forNeed", { need: o.subject.need.label }) : t("offerings.forSubject")}</p>
              </article>
            ))}
            {wallet.offerings.nextCursor ? (
              <button type="button" className="btn btn-soft" style={{ alignSelf: "center" }} disabled={more} onClick={() => void loadMore()}>
                {t("offerings.more")}
              </button>
            ) : null}
          </div>
        )}
      </section>
    </div>
  );
}
