"use client";
import { useTranslations } from "next-intl";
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
  const t = useTranslations("Login");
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
    const timer = setTimeout(() => setWait((w) => w - 1), 1000);
    return () => clearTimeout(timer);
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
      toast(r.deletionCancelled ? t("welcomeBack") : t("welcome"));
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
          <h1 className={styles.title}>{t("title")}</h1>
          <p className="muted">{t("intro")}</p>
          <label className={styles.label} htmlFor="phone">
            {t("phoneLabel")}
          </label>
          <div className={styles.phoneRow}>
            <select
              className={styles.country}
              value={country}
              onChange={(e) => setCountry(e.target.value)}
              aria-label={t("country")}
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
              placeholder={c?.iso2 === "FR" ? "06 12 34 56 78" : c?.phoneLength === 10 ? "07 00 00 00 00" : t("phonePlaceholder")}
              value={phone}
              onChange={(e) => setPhone(e.target.value.replace(/[^\d\s.+-]/g, ""))}
              required
            />
          </div>
          {message ? <p className={styles.message} role="status">{message}</p> : null}
          <button type="submit" className="btn btn-primary btn-lg" disabled={busy || phone.trim().length < 6}>
            {busy ? t("sending") : t("sendCode")}
          </button>
          <p className={styles.small}>
            <Icon name="lock" size={14} /> {t("noPassword")}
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
          <h1 className={styles.title}>{t("codeTitle")}</h1>
          <p className="muted">
            {t("sentTo", { phone: `${c?.phoneCode ?? ""} ${phone}`.trim() })}{" "}
            <button type="button" className={styles.link} onClick={() => setStep("phone")}>
              {t("changeNumber")}
            </button>
          </p>
          <label className="sr-only" htmlFor="otp">
            {t("codeLabel", { count: codeLength })}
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
            {busy ? t("verifying") : t("signIn")}
          </button>
          <p className={styles.small} aria-live="polite">
            {t("noCode")}{" "}
            {wait > 0 ? (
              <span>{t("resendIn", { seconds: wait })}</span>
            ) : (
              <button type="button" className={styles.link} onClick={() => void send()} disabled={busy}>
                {t("resend")}
              </button>
            )}
          </p>
        </form>
      )}
    </div>
  );
}
