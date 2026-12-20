/* eslint-disable @next/next/no-img-element -- photo de l’intercesseur = selfie du compte, lien signé temporaire du stockage */
"use client";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { ApiError, messageOf } from "@/lib/errors";
import { initials } from "@/lib/format";
import { useSession } from "@/lib/client/hooks";
import { fetchMyIntercessor } from "@/lib/client/intercession";
import type { IntercessorProfile } from "@/lib/intercession";
import { EmptyState } from "../EmptyState";
import styles from "../prayer/Prayer.module.css";
import { Commitments } from "./Commitments";
import { ProfileForm } from "./ProfileForm";
import { Subjects } from "./Subjects";
import { WalletPanel } from "./WalletPanel";

/** « Espace intercesseur » : candidature, état du profil, puis sujets à porter et engagements (profil validé). */
export function IntercessionSpace() {
  const t = useTranslations("Intercession");
  const session = useSession();
  const [profile, setProfile] = useState<IntercessorProfile | null>(null);
  const [state, setState] = useState<"loading" | "ready" | "error">("loading");
  const [error, setError] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);
  const [tab, setTab] = useState<"subjects" | "commitments" | "wallet">("subjects");
  const [version, setVersion] = useState(0);
  const [attempt, setAttempt] = useState(0);

  const status = session.status;
  useEffect(() => {
    if (status !== "authenticated") return;
    let alive = true;
    fetchMyIntercessor()
      .then((p) => alive && (setProfile(p), setState("ready")))
      .catch((e) => {
        if (!alive) return;
        if (e instanceof ApiError && e.status === 404) {
          setProfile(null);
          setState("ready");
        } else {
          setError(messageOf(e));
          setState("error");
        }
      });
    return () => {
      alive = false;
    };
  }, [status, attempt]);

  if (status === "unknown") return <div className={`${styles.wrap} ${styles.wide}`} aria-busy="true" />;
  if (status === "guest") {
    return (
      <div className={`${styles.wrap} ${styles.wide}`}>
        <EmptyState icon="user" title={t("guestTitle")}>
          <Link href="/connexion?next=/intercession" className="btn btn-primary">
            {t("signIn")}
          </Link>
        </EmptyState>
      </div>
    );
  }

  const head = (
    <header className={styles.head}>
      <h1 className={styles.title}>{t("title")}</h1>
      <p className={styles.lead}>{t("lead")}</p>
    </header>
  );

  if (state === "loading") return <div className={`${styles.wrap} ${styles.wide}`} aria-busy="true">{head}</div>;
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

  // Pas encore de profil : présentation et candidature
  if (!profile) {
    return (
      <div className={`${styles.wrap} ${styles.wide}`}>
        {head}
        <section className={styles.signIn}>
          <strong>{t("intro.title")}</strong>
          <p className="muted">{t("intro.text")}</p>
          <ul className="muted" style={{ paddingLeft: 18, display: "flex", flexDirection: "column", gap: 4 }}>
            <li>{t("intro.point1")}</li>
            <li>{t("intro.point2")}</li>
            <li>{t("intro.point3")}</li>
          </ul>
        </section>
        <ProfileForm profile={null} onSaved={setProfile} />
      </div>
    );
  }

  const verified = profile.status === "VERIFIED";
  return (
    <div className={`${styles.wrap} ${styles.wide}`}>
      {head}
      <section className={styles.request} aria-label={profile.displayName}>
        <div className={styles.pray} style={{ background: "none", padding: 0 }}>
          <span className={styles.avatar} aria-hidden="true">
            {profile.photoUrl ? <img src={profile.photoUrl} alt="" width={44} height={44} /> : initials(profile.displayName)}
          </span>
          <div className={styles.prayBody}>
            <div className={styles.badges}>
              <strong>{profile.displayName}</strong>
              <span className={`${styles.badge} ${verified ? styles.badgeGreen : ""}`}>{t(`state.${profile.status}`)}</span>
            </div>
            {profile.organization ? <span className={styles.note}>{profile.organization.name}</span> : null}
          </div>
        </div>
        {profile.status !== "VERIFIED" ? <p className={styles.progress}>{t(`state.${profile.status}Text`)}</p> : null}
        {profile.verificationNote && (profile.status === "REJECTED" || profile.status === "SUSPENDED") ? (
          <p className={styles.note}>{t("state.reason", { reason: profile.verificationNote })}</p>
        ) : null}
        {verified ? (
          <p className={styles.note}>
            {t("stats", { active: profile.stats.activeCommitments, checkIns: profile.stats.checkIns })}
            {typeof profile.stats.attendanceRate === "number" ? ` · ${t("stats_attendance", { rate: profile.stats.attendanceRate })}` : ""}
          </p>
        ) : null}
        {verified ? (
          <Link href={`/intercesseurs/${profile.id}`} className="accent-text">
            {t("publicPage")}
          </Link>
        ) : null}
        {editing ? (
          <ProfileForm
            profile={profile}
            onSaved={(p) => {
              setProfile(p);
              setEditing(false);
            }}
            onCancel={() => setEditing(false)}
          />
        ) : (
          <div className={styles.actions}>
            <button type="button" className="btn btn-soft btn-sm" onClick={() => setEditing(true)}>
              {t("state.edit")}
            </button>
          </div>
        )}
      </section>

      {verified ? (
        <>
          <div className={styles.tabs} role="tablist" aria-label={t("tabs.label")}>
            {(["subjects", "commitments", "wallet"] as const).map((k) => (
              <button key={k} type="button" role="tab" className="chip" aria-selected={tab === k} onClick={() => setTab(k)}>
                {t(`tabs.${k}`)}
              </button>
            ))}
          </div>
          {tab === "subjects" ? (
            <Subjects timezone={profile.timezone} onCommitted={() => setVersion((v) => v + 1)} />
          ) : tab === "commitments" ? (
            <Commitments timezone={profile.timezone} reloadKey={version} />
          ) : (
            <WalletPanel />
          )}
        </>
      ) : null}
    </div>
  );
}
