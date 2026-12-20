"use client";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { PRO_URL } from "@/lib/config";
import { ApiError, messageOf } from "@/lib/errors";
import { useSession } from "@/lib/client/hooks";
import { fetchMyServant, fetchServantEligibility, requestServantReactivation } from "@/lib/client/servants";
import { toast } from "@/lib/client/toast";
import { identityNeeded, type MyServant, type ServantEligibility } from "@/lib/servants";
import { Avatar } from "../Cover";
import { EmptyState } from "../EmptyState";
import styles from "../prayer/Prayer.module.css";
import { TypeBadge } from "./ServantCard";
import { ServantForm } from "./ServantForm";
import { ServantKyc } from "./ServantKyc";

/** Renvoi vers le ministère (pro.eclesify.com) : pour qui dirige une église ou y prêche. */
export function ChurchNotice({ church }: { church: { name: string } | null }) {
  const t = useTranslations("Servants.church");
  return (
    <section className={styles.signIn} role="status">
      <strong>{church ? t("title", { church: church.name }) : t("titleAsk")}</strong>
      <p className="muted">{t("text")}</p>
      <a href={PRO_URL} className="btn btn-primary" style={{ alignSelf: "flex-start" }} target="_blank" rel="noopener noreferrer">
        {t("cta")}
      </a>
    </section>
  );
}

/** « Mon espace serviteur » : demande (question, profil, identité), suivi du statut, puis espace du serviteur validé. */
export function ServantSpace() {
  const t = useTranslations("Servants.space");
  const session = useSession();
  const [elig, setElig] = useState<ServantEligibility | null>(null);
  const [profile, setProfile] = useState<MyServant | null>(null);
  const [state, setState] = useState<"loading" | "ready" | "error">("loading");
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [step, setStep] = useState<"ask" | "church" | "form">("ask");
  const [editing, setEditing] = useState(false);
  const [busy, setBusy] = useState(false);

  const status = session.status;
  useEffect(() => {
    if (status !== "authenticated") return;
    let alive = true;
    (async () => {
      try {
        const e = await fetchServantEligibility();
        let p: MyServant | null = null;
        if (e.hasProfile) {
          try {
            p = await fetchMyServant();
          } catch (err) {
            if (!(err instanceof ApiError && err.status === 404)) throw err;
          }
        }
        if (!alive) return;
        setElig(e);
        setProfile(p);
        setState("ready");
      } catch (err) {
        if (!alive) return;
        setError(messageOf(err));
        setState("error");
      }
    })();
    return () => {
      alive = false;
    };
  }, [status, attempt]);

  if (status === "unknown") return <div className={`${styles.wrap} ${styles.wide}`} aria-busy="true" />;
  if (status === "guest") {
    return (
      <div className={`${styles.wrap} ${styles.wide}`}>
        <EmptyState icon="user" title={t("guestTitle")}>
          <Link href="/connexion?next=/profil/serviteur" className="btn btn-primary">
            {t("signIn")}
          </Link>
        </EmptyState>
      </div>
    );
  }

  const head = (
    <header className={styles.head}>
      <h1 className={styles.title}>{t(profile ? "titleMine" : "title")}</h1>
      <p className={styles.lead}>{t(profile ? "leadMine" : "lead")}</p>
    </header>
  );
  if (state === "loading") {
    return (
      <div className={`${styles.wrap} ${styles.wide}`} aria-busy="true">
        {head}
      </div>
    );
  }
  if (state === "error") {
    return (
      <div className={`${styles.wrap} ${styles.wide}`}>
        {head}
        <p className={styles.error} role="alert">
          {error || t("loadError")}
        </p>
        <button type="button" className="btn btn-soft" style={{ alignSelf: "flex-start" }} onClick={() => (setState("loading"), setAttempt((n) => n + 1))}>
          {t("retry")}
        </button>
      </div>
    );
  }

  // Pas de profil : renvoi vers le ministère, ou parcours de demande
  if (!profile) {
    if (elig?.church) {
      return (
        <div className={`${styles.wrap} ${styles.wide}`}>
          {head}
          <ChurchNotice church={elig.church} />
        </div>
      );
    }
    return (
      <div className={`${styles.wrap} ${styles.wide}`}>
        {head}
        <section className={styles.signIn}>
          <strong>{t("intro.title")}</strong>
          <p className="muted">{t("intro.text")}</p>
        </section>
        {step === "ask" ? (
          <section className={styles.request} aria-label={t("ask.question")}>
            <strong>{t("ask.question")}</strong>
            <p className={styles.note}>{t("ask.hint")}</p>
            <div className={styles.actions}>
              <button type="button" className="btn btn-soft" onClick={() => setStep("church")}>
                {t("ask.yes")}
              </button>
              <button type="button" className="btn btn-primary" onClick={() => setStep("form")}>
                {t("ask.no")}
              </button>
            </div>
          </section>
        ) : step === "church" ? (
          <>
            <ChurchNotice church={null} />
            <button type="button" className="btn btn-ghost" style={{ alignSelf: "flex-start" }} onClick={() => setStep("ask")}>
              {t("ask.back")}
            </button>
          </>
        ) : (
          <ServantForm profile={null} onSaved={setProfile} onCancel={() => setStep("ask")} />
        )}
      </div>
    );
  }

  const p = profile;
  const verified = p.status === "VERIFIED";
  const suspended = p.status === "SUSPENDED";
  const reactivate = async () => {
    if (busy) return;
    setBusy(true);
    try {
      setProfile(await requestServantReactivation());
      toast(t("reactivationSent"));
    } catch (err) {
      toast(messageOf(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className={`${styles.wrap} ${styles.wide}`}>
      {head}
      {suspended ? (
        <section className={styles.signIn} role="status" aria-label={t("suspended.title")}>
          <strong>{t("suspended.title")}</strong>
          <p className="muted">{t(p.suspensionReason === "CHURCH_ROLE" ? "suspended.church" : "suspended.admin")}</p>
          {p.verificationNote ? <p className={styles.note}>{t("reason", { reason: p.verificationNote })}</p> : null}
          {p.suspensionReason === "CHURCH_ROLE" && p.church ? (
            <p className={styles.note}>
              {t("suspended.churchName", { church: p.church.name })}{" "}
              <a href={PRO_URL} className="accent-text" target="_blank" rel="noopener noreferrer">
                {t("suspended.proLink")}
              </a>
            </p>
          ) : null}
          {p.reactivationRequestedAt ? (
            <p className={styles.progress}>{t("suspended.requested")}</p>
          ) : p.canRequestReactivation ? (
            <button type="button" className="btn btn-primary" style={{ alignSelf: "flex-start" }} disabled={busy} onClick={() => void reactivate()}>
              {busy ? t("sending") : t("suspended.reactivate")}
            </button>
          ) : null}
        </section>
      ) : null}

      <section className={styles.request} aria-label={p.displayName}>
        <div className={styles.pray} style={{ background: "none", padding: 0, alignItems: "center" }}>
          <Avatar src={p.photoUrl} name={p.displayName} size={64} />
          <div className={styles.prayBody}>
            <div className={styles.badges}>
              <strong style={{ fontSize: 18 }}>{p.displayName}</strong>
              <span className={`${styles.badge} ${verified ? styles.badgeGreen : ""}`}>{t(`state.${p.status}`)}</span>
            </div>
            <div className={styles.badges}>
              <TypeBadge type={p.type} />
            </div>
            <span className={styles.note}>{[p.city, p.country.name].filter(Boolean).join(", ")}</span>
          </div>
        </div>
        {!suspended ? <p className={styles.progress}>{t(`state.${p.status}Text`)}</p> : null}
        {p.status === "REJECTED" && p.verificationNote ? <p className={styles.note}>{t("reason", { reason: p.verificationNote })}</p> : null}
        {verified ? (
          <>
            <p className={styles.note}>{t("followers", { count: p.stats.followers })}</p>
            <Link href={`/serviteurs/${p.slug}`} className="accent-text">
              {t("publicPage")}
            </Link>
          </>
        ) : null}
        {p.identity.status === "VERIFIED" && p.identity.source === "INTERCESSOR" ? <p className={styles.note}>{t("identity.reused")}</p> : null}
        {p.identity.status === "PENDING" ? <p className={styles.note}>{t("identity.PENDING")}</p> : null}
        {editing ? (
          <ServantForm
            profile={p}
            onSaved={(next) => {
              setProfile(next);
              setEditing(false);
            }}
            onCancel={() => setEditing(false)}
          />
        ) : !suspended ? (
          <div className={styles.actions}>
            <button type="button" className="btn btn-soft btn-sm" onClick={() => setEditing(true)}>
              {t("edit")}
            </button>
          </div>
        ) : null}
      </section>

      {!suspended && identityNeeded(p) ? (
        <section className={styles.request} aria-label={t("identity.title")}>
          {p.identity.status === "REJECTED" ? (
            <p className={styles.error} role="alert">
              {p.identity.note ? t("identity.rejectedWithReason", { reason: p.identity.note }) : t("identity.rejected")}
            </p>
          ) : (
            <p className={styles.progress}>{t("identity.needed")}</p>
          )}
          <ServantKyc onDone={(k) => setProfile({ ...p, identity: { status: k.status ?? "PENDING", source: "SERVANT", note: null } })} />
        </section>
      ) : null}
    </div>
  );
}
