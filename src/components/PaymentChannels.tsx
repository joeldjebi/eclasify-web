"use client";
import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { getLastPayChannel } from "@/lib/client/storage";
import {
  CHANNEL_POLL_MAX,
  CHANNEL_POLL_MS,
  isCodeMethod,
  isHttpUrl,
  isLinkMethod,
  pspChannels,
  type PaymentChannel,
  type QuoteChannelFields,
  type ValidationItem,
} from "@/lib/payment";
import { Icon } from "./Icon";
import styles from "./SeedFlow.module.css";

/**
 * Choix du moyen de paiement (agrégateur PSP seulement) : la liste vient du devis, le dernier canal utilisé
 * est présélectionné s'il est toujours proposé. Avec l'agrégateur à lien, `channels` reste null : rien ne change.
 */
export function useChannelChoice() {
  const [channels, setChannels] = useState<PaymentChannel[] | null>(null);
  const [pick, setPick] = useState<string | null>(null);
  const channel = pick && channels?.some((c) => c.code === pick) ? pick : null;
  /** À appeler avec chaque devis reçu (jamais avec un échec : on garde alors la liste connue). */
  const onQuote = useCallback((q: QuoteChannelFields) => {
    const list = pspChannels(q);
    setChannels(list);
    if (!list) return;
    setPick((cur) => {
      if (cur && list.some((c) => c.code === cur)) return cur;
      const last = getLastPayChannel();
      return last && list.some((c) => c.code === last) ? last : null;
    });
  }, []);
  return { channels, channel, setChannel: setPick, onQuote, needsChannel: channels !== null && channel === null };
}

export function ChannelPicker({ channels, value, onChange }: { channels: PaymentChannel[]; value: string | null; onChange: (code: string) => void }) {
  const t = useTranslations("PaymentChannel");
  return (
    <fieldset className={styles.fieldset}>
      <legend className={styles.legend}>{t("legend")}</legend>
      <div className={styles.chips} role="radiogroup" aria-label={t("legend")}>
        {channels.map((c) => (
          <button key={c.code} type="button" role="radio" className="chip" aria-checked={value === c.code} onClick={() => onChange(c.code)}>
            <Icon name={c.type === "card" ? "wallet" : "phone"} size={16} /> {c.name}
            <span className="muted" style={{ fontSize: 12 }}>
              {" · "}
              {t(c.type === "card" ? "card" : "mobileMoney")}
            </span>
          </button>
        ))}
      </div>
      {value === null ? (
        <p className="muted" style={{ fontSize: 13 }}>
          {t("choose")}
        </p>
      ) : null}
    </fieldset>
  );
}

/**
 * Écran d'attente quand aucune URL de paiement n'est renvoyée : instructions à suivre (code USSD, validation
 * sur le téléphone…), puis interrogation du statut toutes les 3 s (~3 min) et passage à la page de résultat.
 */
export function PaymentWait({ items, poll, resultHref }: { items: ValidationItem[]; poll: () => Promise<"pending" | "success" | "failed">; resultHref: string }) {
  const t = useTranslations("PaymentChannel");
  const router = useRouter();
  const [gaveUp, setGaveUp] = useState(false);
  const [round, setRound] = useState(0);
  const [copied, setCopied] = useState<string | null>(null);
  const pollRef = useRef(poll);
  useEffect(() => {
    pollRef.current = poll;
  });

  useEffect(() => {
    let stop = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const pause = (ms: number) => new Promise<void>((resolve) => (timer = setTimeout(resolve, ms)));
    void (async () => {
      for (let i = 0; i < CHANNEL_POLL_MAX && !stop; i++) {
        await pause(CHANNEL_POLL_MS);
        if (stop) return;
        try {
          const outcome = await pollRef.current();
          if (stop) return;
          if (outcome !== "pending") {
            router.push(resultHref);
            return;
          }
        } catch {
          // injoignable un instant : on réessaie au prochain tour
        }
      }
      if (!stop) setGaveUp(true);
    })();
    return () => {
      stop = true;
      if (timer) clearTimeout(timer);
    };
  }, [round, resultHref, router]);

  const copy = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(text);
    } catch {
      // presse-papiers indisponible : le code reste affiché
    }
  };

  return (
    <div className={styles.card} aria-busy={!gaveUp}>
      <p className={styles.kicker}>{t("waitKicker")}</p>
      <h1 className={styles.title}>{gaveUp ? t("slowTitle") : t("waitTitle")}</h1>
      <p className="muted" aria-live="polite">
        {gaveUp ? t("slowText") : t("waitText")}
      </p>
      <ul style={{ listStyle: "none", padding: 0, margin: 0, display: "flex", flexDirection: "column", gap: 12 }}>
        {items.map((it, i) => (
          <li key={`${it.method}-${i}`} style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            {isLinkMethod(it.method) && isHttpUrl(it.data) ? (
              <a href={it.data} target="_blank" rel="noopener noreferrer" className="btn btn-soft">
                <Icon name="external" size={16} /> {t("open")}
              </a>
            ) : isCodeMethod(it.method) ? (
              <div style={{ display: "flex", gap: 10, alignItems: "center", flexWrap: "wrap" }}>
                <code style={{ fontSize: 22, fontWeight: 700, letterSpacing: "0.04em" }}>{it.data}</code>
                <button type="button" className="btn btn-soft" onClick={() => void copy(it.data)}>
                  {copied === it.data ? t("copied") : t("copy")}
                </button>
              </div>
            ) : (
              <p>{it.data}</p>
            )}
          </li>
        ))}
      </ul>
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
    </div>
  );
}
