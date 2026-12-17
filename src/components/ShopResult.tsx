"use client";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { useEffect, useState } from "react";
import { messageOf } from "@/lib/errors";
import { useSession } from "@/lib/client/hooks";
import { fetchOrder } from "@/lib/client/shop";
import { appReturnLink, ORDER_POLL_MAX, ORDER_POLL_MS, orderOutcome, type OrderView } from "@/lib/shop";
import { Icon } from "./Icon";
import { OrderDetail } from "./OrderDetail";
import styles from "./SeedFlow.module.css";

/**
 * Page de retour du paiement : interroge le statut toutes les 3 s tant qu'il est en attente (le callback de
 * FineoPay peut arriver après le retour du navigateur). Ouverte depuis l'app (`?from=app`), elle renvoie
 * seulement vers l'app, qui interroge elle-même le statut.
 */
export function ShopResult({ id, fromApp }: { id: string; fromApp: boolean }) {
  return fromApp ? <BackToApp id={id} /> : <WebResult id={id} />;
}

function BackToApp({ id }: { id: string }) {
  const t = useTranslations("ShopResult");
  const link = appReturnLink(id);
  useEffect(() => {
    const timer = setTimeout(() => window.location.assign(link), 600);
    return () => clearTimeout(timer);
  }, [link]);
  return (
    <div className={styles.card}>
      <h1 className={styles.title}>{t("appTitle")}</h1>
      <p className="muted">{t("appText")}</p>
      <a href={link} className="btn btn-primary btn-lg">
        {t("backToApp")}
      </a>
    </div>
  );
}

function WebResult({ id }: { id: string }) {
  const t = useTranslations("ShopResult");
  const session = useSession();
  const [order, setOrder] = useState<OrderView | null>(null);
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
      for (let i = 0; i < ORDER_POLL_MAX && !stop; i++) {
        try {
          const o = await fetchOrder(id);
          if (stop) return;
          setOrder(o);
          setError(null);
          if (orderOutcome(o.status) !== "pending") return;
        } catch (e) {
          if (stop) return;
          setError(messageOf(e));
        }
        await pause(ORDER_POLL_MS);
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
        <Link href={`/connexion?next=${encodeURIComponent(`/boutique/retour/${id}`)}`} className="btn btn-primary btn-lg">
          {t("signIn")}
        </Link>
      </div>
    );
  }

  const outcome = order ? orderOutcome(order.status) : "pending";

  if (outcome === "success" && order) {
    return (
      <div className={styles.card}>
        <span className={styles.okIcon}>
          <Icon name="check" size={34} />
        </span>
        <h1 className={styles.title}>{t("successTitle")}</h1>
        <p className="muted">{t("successText")}</p>
        <OrderDetail order={order} />
        <Link href="/bibliotheque?onglet=achats" className="btn btn-primary btn-lg">
          {t("myOrders")}
        </Link>
        <Link href={`/e/${order.organization.slug}#boutique`} className="btn btn-soft">
          {t("backToShop")}
        </Link>
      </div>
    );
  }

  if (outcome === "failed" && order) {
    return (
      <div className={styles.card}>
        <h1 className={styles.title}>{t("failedTitle")}</h1>
        <p className="muted">{order.status === "EXPIRED" ? t("expiredText") : t("failedText")}</p>
        <Link href={order.items[0] ? `/boutique/produit/${order.items[0].productId}` : `/e/${order.organization.slug}#boutique`} className="btn btn-primary btn-lg">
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
      <Link href="/bibliotheque?onglet=achats" className="btn btn-ghost">
        {t("myOrders")}
      </Link>
    </div>
  );
}
