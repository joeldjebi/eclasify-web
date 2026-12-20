"use client";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { fullName } from "@/lib/format";
import { ApiError, messageOf } from "@/lib/errors";
import { useApi, useMounted, useSession } from "@/lib/client/hooks";
import { api, logout, setMe } from "@/lib/client/session";
import { getThemePref, type ThemePref } from "@/lib/client/storage";
import { toast } from "@/lib/client/toast";
import type { ServantEligibility } from "@/lib/servants";
import type { Me } from "@/lib/types";
import { Avatar } from "./Cover";
import { EmptyState } from "./EmptyState";
import { Icon } from "./Icon";
import { LanguageSwitcher } from "./LanguageSwitcher";
import { applyTheme } from "./ThemeToggle";
import styles from "./Profile.module.css";

/** Raisons de départ (valeur envoyée à l'API → clé de `Profile.reasons`). */
const REASONS = [
  ["", "none"],
  ["NOT_USEFUL", "notUseful"],
  ["PRIVACY", "privacy"],
  ["TOO_MANY_NOTIFICATIONS", "notifications"],
  ["OTHER_ACCOUNT", "otherAccount"],
  ["TECHNICAL_ISSUES", "technical"],
  ["OTHER", "other"],
] as const;

function Appearance() {
  const t = useTranslations("Profile");
  const mounted = useMounted();
  const [pref, setPref] = useState<ThemePref>(() => (typeof window === "undefined" ? "system" : getThemePref()));
  const opts: [ThemePref, string][] = [
    ["system", t("themeSystem")],
    ["light", t("themeLight")],
    ["dark", t("themeDark")],
  ];
  return (
    <section className={styles.card} aria-labelledby="apparence">
      <h2 id="apparence" className={styles.cardTitle}>
        {t("appearance")}
      </h2>
      <div className={`segmented ${styles.segment}`} role="radiogroup" aria-label={t("appearance")}>
        {opts.map(([v, l]) => (
          <button
            key={v}
            type="button"
            role="radio"
            aria-checked={mounted && pref === v}
            className="chip"
            onClick={() => {
              setPref(v);
              applyTheme(v);
            }}
          >
            {l}
          </button>
        ))}
      </div>
      <p className="faint" style={{ fontSize: 13 }}>
        {t("themeHint")}
      </p>
      <div className={styles.langRow}>
        <span id="profil-langue" className={styles.label}>
          {t("language")}
        </span>
        <LanguageSwitcher />
      </div>
    </section>
  );
}

function Identity({ me }: { me: Me }) {
  const t = useTranslations("Profile");
  const [first, setFirst] = useState(me.firstName ?? "");
  const [last, setLast] = useState(me.lastName ?? "");
  const [busy, setBusy] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const name = fullName(me) ?? t("member");

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      const body: Record<string, string> = {};
      if (first.trim()) body.firstName = first.trim();
      if (last.trim()) body.lastName = last.trim();
      const upd = await api<Me>("auth/me", { method: "PATCH", body, auth: true });
      setMe(upd);
      toast(t("saved"));
    } catch (err) {
      toast(messageOf(err));
    } finally {
      setBusy(false);
    }
  };
  const upload = async (file: File) => {
    if (file.size > 5 * 1024 * 1024) return toast(t("photoTooBig"));
    if (!/^image\/(jpeg|png|webp)$/.test(file.type)) return toast(t("photoType"));
    const fd = new FormData();
    fd.append("file", file);
    setBusy(true);
    try {
      const upd = await api<Me>("auth/me/avatar", { method: "POST", body: fd, auth: true });
      setMe(upd);
      toast(t("photoUpdated"));
    } catch (err) {
      toast(messageOf(err));
    } finally {
      setBusy(false);
    }
  };
  const removePhoto = async () => {
    setBusy(true);
    try {
      const upd = await api<Me>("auth/me/avatar", { method: "DELETE", auth: true });
      setMe(upd);
      toast(t("photoRemoved"));
    } catch (err) {
      toast(messageOf(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className={styles.card} aria-labelledby="compte">
      <div className={styles.identity}>
        <Avatar src={me.avatarUrl} name={name} size={88} />
        <div className={styles.identityBody}>
          <h1 id="compte" className={styles.name}>
            {name}
          </h1>
          <p className="muted">{me.phone ?? me.email}</p>
          <div className={styles.row}>
            <button type="button" className="btn btn-soft btn-sm" onClick={() => fileRef.current?.click()} disabled={busy}>
              <Icon name="camera" size={16} /> {me.avatarUrl ? t("changePhoto") : t("addPhoto")}
            </button>
            {me.avatarUrl ? (
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => void removePhoto()} disabled={busy}>
                {t("removePhoto")}
              </button>
            ) : null}
            <input
              ref={fileRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              hidden
              onChange={(e) => {
                const f = e.target.files?.[0];
                e.target.value = "";
                if (f) void upload(f);
              }}
            />
          </div>
        </div>
      </div>
      <form className={styles.form} onSubmit={save}>
        <label>
          <span className={styles.label}>{t("firstName")}</span>
          <input className="input" value={first} onChange={(e) => setFirst(e.target.value)} maxLength={80} autoComplete="given-name" />
        </label>
        <label>
          <span className={styles.label}>{t("lastName")}</span>
          <input className="input" value={last} onChange={(e) => setLast(e.target.value)} maxLength={80} autoComplete="family-name" />
        </label>
        <button type="submit" className="btn btn-primary" disabled={busy}>
          {t("save")}
        </button>
      </form>
    </section>
  );
}

function DeleteAccount() {
  const t = useTranslations("Profile");
  const router = useRouter();
  const [step, setStep] = useState<"idle" | "confirm" | "code">("idle");
  const [method, setMethod] = useState<"code" | "password">("code");
  const [secret, setSecret] = useState("");
  const [reason, setReason] = useState("");
  const [graceDays, setGraceDays] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<string | null>(null);

  const start = async () => {
    setBusy(true);
    setNote(null);
    try {
      const r = await api<{ method: "code" | "password"; graceDays?: number }>("auth/me/deletion/request", { method: "POST", auth: true });
      setMethod(r.method);
      setGraceDays(r.graceDays ?? null);
      setStep("code");
    } catch (err) {
      if (err instanceof ApiError && err.code === "SOLE_ORG_ADMIN") {
        setNote(t("soleAdmin"));
      } else setNote(messageOf(err));
    } finally {
      setBusy(false);
    }
  };
  const confirm = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setNote(null);
    try {
      await api("auth/me", {
        method: "DELETE",
        body: { ...(method === "code" ? { code: secret } : { password: secret }), ...(reason ? { reason } : {}) },
        auth: true,
      });
      await logout();
      toast(t("deletionScheduled"));
      router.replace("/accueil");
    } catch (err) {
      setNote(err instanceof ApiError && (err.status === 401 || err.status === 400) ? t("wrongCode") : messageOf(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className={styles.card} aria-labelledby="suppression">
      <h2 id="suppression" className={styles.cardTitle}>
        {t("deleteTitle")}
      </h2>
      {step === "idle" ? (
        <>
          <p className="muted">{t("deleteIntro")}</p>
          <button type="button" className="btn btn-soft btn-sm" onClick={() => setStep("confirm")}>
            {t("continue")}
          </button>
        </>
      ) : step === "confirm" ? (
        <>
          <label>
            <span className={styles.label}>{t("reasonLabel")}</span>
            <select className="input" value={reason} onChange={(e) => setReason(e.target.value)}>
              {REASONS.map(([v, k]) => (
                <option key={v} value={v}>
                  {t(`reasons.${k}`)}
                </option>
              ))}
            </select>
          </label>
          <div className={styles.row}>
            <button type="button" className="btn btn-soft btn-sm" onClick={() => void start()} disabled={busy}>
              {t("getCode")}
            </button>
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => setStep("idle")}>
              {t("cancel")}
            </button>
          </div>
        </>
      ) : (
        <form className={styles.form} onSubmit={confirm}>
          <label>
            <span className={styles.label}>{method === "code" ? t("smsCode") : t("password")}</span>
            <input
              className="input"
              type={method === "code" ? "text" : "password"}
              inputMode={method === "code" ? "numeric" : undefined}
              autoComplete={method === "code" ? "one-time-code" : "current-password"}
              value={secret}
              onChange={(e) => setSecret(method === "code" ? e.target.value.replace(/\D/g, "").slice(0, 6) : e.target.value)}
            />
          </label>
          <p className="faint" style={{ fontSize: 13 }}>
            {t("deleteWhen", { days: graceDays ?? 30 })}
          </p>
          <div className={styles.row}>
            <button type="submit" className="btn btn-soft btn-sm" disabled={busy || secret.length < 4}>
              {t("confirmDelete")}
            </button>
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => setStep("idle")}>
              {t("cancel")}
            </button>
          </div>
        </form>
      )}
      {note ? <p className="notice">{note}</p> : null}
    </section>
  );
}

export function Profile() {
  const t = useTranslations("Profile");
  const s = useSession();
  const router = useRouter();
  const servant = useApi<ServantEligibility>(s.status === "authenticated" ? "me/servant/eligibility" : null);
  if (s.status === "unknown") return <div className="page" aria-busy="true" />;
  if (s.status === "guest" || !s.me) {
    return (
      <div className="page">
        <EmptyState icon="user" title={t("guestTitle")}>
          <p>{t("guestText")}</p>
          <Link href="/connexion?next=/profil" className="btn btn-primary">
            {t("signIn")}
          </Link>
        </EmptyState>
        <div className={styles.wrap}>
          <Appearance />
        </div>
      </div>
    );
  }
  return (
    <div className="page">
      <div className={styles.wrap}>
        <Identity me={s.me} />
        <Appearance />
        <section className={styles.card}>
          <Link href="/bibliotheque?onglet=semences" className={styles.linkRow}>
            <Icon name="seed" /> {t("mySeeds")} <Icon name="chevronRight" size={18} />
          </Link>
          <Link href="/profil/prieres" className={styles.linkRow}>
            <Icon name="handHeart" /> {t("prayers")} <Icon name="chevronRight" size={18} />
          </Link>
          <Link href="/profil/offrandes" className={styles.linkRow}>
            <Icon name="handHeart" /> {t("offerings")} <Icon name="chevronRight" size={18} />
          </Link>
          <Link href="/intercession" className={styles.linkRow}>
            <Icon name="handHeart" /> {t("intercession")} <Icon name="chevronRight" size={18} />
          </Link>
          <Link href="/profil/serviteur" className={styles.linkRow}>
            <Icon name="user" /> {t(servant.data?.hasProfile ? "servantSpace" : "servantApply")} <Icon name="chevronRight" size={18} />
          </Link>
          <button
            type="button"
            className={styles.linkRow}
            onClick={async () => {
              await logout();
              toast(t("signedOut"));
              router.replace("/accueil");
            }}
          >
            <Icon name="logout" /> {t("signOut")} <Icon name="chevronRight" size={18} />
          </button>
        </section>
        <DeleteAccount />
      </div>
    </div>
  );
}
