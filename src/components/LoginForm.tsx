"use client";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { DEFAULT_COUNTRY } from "@/lib/config";
import { ApiError, messageOf } from "@/lib/errors";
import { useApi, useSession } from "@/lib/client/hooks";
import { requestOtp, verifyOtp } from "@/lib/client/session";
import { toast } from "@/lib/client/toast";
import { safeNext } from "@/lib/safe-next";
import type { Country } from "@/lib/types";
import { Icon } from "./Icon";
import { LogoMark } from "./Logo";
import styles from "./LoginForm.module.css";

export function LoginForm() {
  const router = useRouter();
  const params = useSearchParams();
  const next = safeNext(params.get("next"));
  const session = useSession();
  const { data: countries } = useApi<Country[]>("countries");
  const [country, setCountry] = useState(DEFAULT_COUNTRY);
  const [phone, setPhone] = useState("");
  const [step, setStep] = useState<"phone" | "code">("phone");
  const [code, setCode] = useState("");
  const [codeLength, setCodeLength] = useState(4);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [wait, setWait] = useState(0);
  const codeRef = useRef<HTMLInputElement>(null);

  const c = countries?.find((x) => x.iso2 === country);

  useEffect(() => {
    if (session.status === "authenticated" && step === "phone") router.replace(next);
  }, [session.status, step, next, router]);

  useEffect(() => {
    if (wait <= 0) return;
    const t = setTimeout(() => setWait((w) => w - 1), 1000);
    return () => clearTimeout(t);
  }, [wait]);

  const send = async () => {
    setBusy(true);
    setMessage(null);
    try {
      const r = await requestOtp(country, phone.trim());
      setStep("code");
      setCode("");
      setCodeLength(r.codeLength === 6 ? 6 : 4);
      setWait(r.retryAfterSec ?? 60);
      setTimeout(() => codeRef.current?.focus(), 50);
    } catch (e) {
      if (e instanceof ApiError && e.retryAfterSec) {
        setWait(e.retryAfterSec);
        if (step === "phone") setStep("code");
      }
      setMessage(messageOf(e));
    } finally {
      setBusy(false);
    }
  };

  const verify = async (value: string) => {
    setBusy(true);
    setMessage(null);
    try {
      const r = await verifyOtp(country, phone.trim(), value);
      toast(r.deletionCancelled ? "Bon retour ! La suppression de votre compte est annulée." : "Bienvenue sur Eclesify !");
      router.replace(next);
    } catch (e) {
      setMessage(messageOf(e));
      setCode("");
      codeRef.current?.focus();
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className={styles.card}>
      <LogoMark size={48} />
      {step === "phone" ? (
        <form
          className={styles.form}
          onSubmit={(e) => {
            e.preventDefault();
            if (phone.trim().length >= 6) void send();
          }}
        >
          <h1 className={styles.title}>Connexion</h1>
          <p className="muted">Retrouvez vos favoris, vos abonnements et votre reprise de lecture sur tous vos appareils.</p>
          <label className={styles.label} htmlFor="phone">
            Numéro de téléphone
          </label>
          <div className={styles.phoneRow}>
            <select
              className={styles.country}
              value={country}
              onChange={(e) => setCountry(e.target.value)}
              aria-label="Pays"
            >
              {(countries ?? [{ iso2: "CI", name: "Côte d'Ivoire", phoneCode: "+225", flag: "🇨🇮" } as Country]).map((x) => (
                <option key={x.iso2} value={x.iso2}>
                  {x.flag ? `${x.flag} ` : ""}
                  {x.phoneCode}
                </option>
              ))}
            </select>
            <input
              id="phone"
              className="input"
              type="tel"
              inputMode="tel"
              autoComplete="tel-national"
              placeholder={c?.phoneLength === 10 ? "07 00 00 00 00" : "Votre numéro"}
              value={phone}
              onChange={(e) => setPhone(e.target.value.replace(/[^\d\s.+-]/g, ""))}
              required
            />
          </div>
          {message ? <p className={styles.message} role="status">{message}</p> : null}
          <button type="submit" className="btn btn-primary btn-lg" disabled={busy || phone.trim().length < 6}>
            {busy ? "Envoi…" : "Recevoir le code par SMS"}
          </button>
          <p className={styles.small}>
            <Icon name="lock" size={14} /> Pas de mot de passe : un code à usage unique vous est envoyé par SMS.
          </p>
        </form>
      ) : (
        <form
          className={styles.form}
          onSubmit={(e) => {
            e.preventDefault();
            if (code.length === codeLength) void verify(code);
          }}
        >
          <h1 className={styles.title}>Entrez le code</h1>
          <p className="muted">
            Envoyé par SMS au {c?.phoneCode ?? ""} {phone}.{" "}
            <button type="button" className={styles.link} onClick={() => setStep("phone")}>
              Modifier le numéro
            </button>
          </p>
          <label className="sr-only" htmlFor="otp">
            Code reçu par SMS ({codeLength} chiffres)
          </label>
          <input
            id="otp"
            ref={codeRef}
            className={`input ${styles.otp}`}
            inputMode="numeric"
            autoComplete="one-time-code"
            pattern="\d*"
            maxLength={codeLength}
            value={code}
            placeholder={"•".repeat(codeLength)}
            onChange={(e) => {
              const v = e.target.value.replace(/\D/g, "").slice(0, codeLength);
              setCode(v);
              if (v.length === codeLength && !busy) void verify(v);
            }}
            style={{ letterSpacing: "0.5em" }}
          />
          {message ? <p className={styles.message} role="status">{message}</p> : null}
          <button type="submit" className="btn btn-primary btn-lg" disabled={busy || code.length !== codeLength}>
            {busy ? "Vérification…" : "Se connecter"}
          </button>
          <p className={styles.small} aria-live="polite">
            Code non reçu ?{" "}
            {wait > 0 ? (
              <span>Nouvel envoi possible dans {wait} s</span>
            ) : (
              <button type="button" className={styles.link} onClick={() => void send()} disabled={busy}>
                Renvoyer le code
              </button>
            )}
          </p>
        </form>
      )}
    </div>
  );
}
