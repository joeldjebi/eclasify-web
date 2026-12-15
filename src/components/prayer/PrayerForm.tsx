"use client";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { ApiError, messageOf } from "@/lib/errors";
import { useApi, useSession } from "@/lib/client/hooks";
import { createPrayer } from "@/lib/client/prayer";
import {
  emptyPrayerForm,
  PRAYER_TEXT_MAX,
  type PrayerChurch,
  type PrayerCreated,
  type PrayerForm as Form,
  validatePrayer,
  WALL_TEXT_MAX,
  withAnonymous,
  withContact,
  withText,
  withWall,
} from "@/lib/prayer";
import { Icon } from "../Icon";
import { DistressHelp } from "./DistressHelp";
import styles from "./Prayer.module.css";

type Need = { slug: string; label: string; shortLabel?: string };

/** « Demander la prière » : un seul écran, sobre et rassurant. */
export function PrayerForm({ preselected }: { preselected?: { id: string; name: string } | null }) {
  const t = useTranslations("Prayer.form");
  const session = useSession();
  const authed = session.status === "authenticated";
  const churches = useApi<{ items: PrayerChurch[] }>(authed ? "me/prayer-requests/churches" : null);
  const needs = useApi<{ items: Need[] }>("catalog/needs");
  const [form, setForm] = useState<Form>(() => emptyPrayerForm());
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState<{ result: PrayerCreated; church: string } | null>(null);

  const options: { id: string; name: string }[] = [...(churches.data?.items ?? [])];
  if (preselected && !options.some((c) => c.id === preselected.id)) options.unshift(preselected);
  const organizationId = form.organizationId || preselected?.id || options[0]?.id || "";
  const current: Form = { ...form, organizationId };
  const patch = (next: Partial<Form>) => setForm({ ...current, ...next });

  if (session.status === "unknown") return <div className={styles.wrap} aria-busy="true" />;

  const who = t(current.visibility === "PRAYER_TEAM" ? "whoTeam" : "whoPastor");

  if (sent) {
    return (
      <div className={styles.wrap}>
        <div className={styles.done}>
          <span className={styles.doneIcon}>
            <Icon name="check" size={28} />
          </span>
          <h1 className={styles.title}>{t("sent.title")}</h1>
          <p className="muted">{t("sent.text", { church: sent.church })}</p>
          {sent.result.wallPost ? <p className="muted">{t("sent.wallPending")}</p> : null}
          {sent.result.distress ? <DistressHelp lines={sent.result.helpLines} /> : null}
          <div className={styles.actions}>
            <Link href="/profil/prieres" className="btn btn-primary">
              {t("sent.mine")}
            </Link>
            <button
              type="button"
              className="btn btn-soft"
              onClick={() => {
                setSent(null);
                setForm(emptyPrayerForm(organizationId));
              }}
            >
              {t("sent.another")}
            </button>
          </div>
        </div>
      </div>
    );
  }

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (busy) return;
    const problem = validatePrayer(current);
    if (problem) {
      setError(t(`errors.${problem}`, { max: problem === "wallTooLong" ? WALL_TEXT_MAX : PRAYER_TEXT_MAX }));
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const result = await createPrayer(current);
      setSent({ result, church: options.find((c) => c.id === organizationId)?.name ?? "" });
    } catch (err) {
      setError(err instanceof ApiError && err.status === 429 ? t("errors.dailyLimit") : messageOf(err));
    } finally {
      setBusy(false);
    }
  };

  const over = current.text.length > PRAYER_TEXT_MAX;

  return (
    <div className={styles.wrap}>
      <header className={styles.head}>
        <h1 className={styles.title}>{t("title")}</h1>
        <p className={styles.lead}>{t("lead")}</p>
      </header>

      <p className={styles.trust}>
        <Icon name="lock" size={20} />
        <span>{t("trust", { who })}</span>
      </p>

      {session.status === "guest" ? (
        <div className={styles.signIn}>
          <strong>{t("signInTitle")}</strong>
          <p className="muted">{t("signInText")}</p>
          <Link href="/connexion?next=/priere" className="btn btn-primary">
            {t("signIn")}
          </Link>
        </div>
      ) : (
        <form className={styles.form} onSubmit={submit} noValidate>
          <div className={styles.field}>
            <label className={styles.label} htmlFor="priere-eglise">
              {t("church")}
            </label>
            {options.length === 0 && !churches.loading ? (
              <>
                <p className={styles.hint}>{t("noChurch")}</p>
                <Link href="/explorer" className="btn btn-soft btn-sm" style={{ alignSelf: "flex-start" }}>
                  {t("findChurch")}
                </Link>
              </>
            ) : (
              <select id="priere-eglise" className="input" value={organizationId} onChange={(e) => patch({ organizationId: e.target.value })}>
                {options.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            )}
          </div>

          <div className={styles.field}>
            <label className={styles.label} htmlFor="priere-sujet">
              {t("subject")}
            </label>
            <select id="priere-sujet" className="input" value={current.needSlug} onChange={(e) => patch({ needSlug: e.target.value })}>
              {(needs.data?.items ?? []).map((n) => (
                <option key={n.slug} value={n.slug}>
                  {n.shortLabel ?? n.label}
                </option>
              ))}
              <option value="other">{t("other")}</option>
            </select>
          </div>

          <div className={styles.field}>
            <label className={styles.label} htmlFor="priere-texte">
              {t("text")}
            </label>
            <textarea
              id="priere-texte"
              className={styles.textarea}
              value={current.text}
              placeholder={t("textPlaceholder")}
              onChange={(e) => setForm(withText(current, e.target.value))}
              aria-describedby="priere-compteur"
            />
            <span id="priere-compteur" className={`${styles.counter} ${over ? styles.counterOver : ""}`}>
              {t("counter", { count: current.text.length, max: PRAYER_TEXT_MAX })}
            </span>
          </div>

          <fieldset className={styles.field} style={{ border: 0, padding: 0, margin: 0 }}>
            <legend className={styles.label}>{t("visibility")}</legend>
            <div className={styles.group}>
              {(["PASTOR_ONLY", "PRAYER_TEAM"] as const).map((v) => (
                <label key={v} className={styles.option}>
                  <input type="radio" name="visibilite" checked={current.visibility === v} onChange={() => patch({ visibility: v })} />
                  <span className={styles.optionBody}>
                    <span className={styles.optionTitle}>{t(v === "PASTOR_ONLY" ? "pastorOnly" : "team")}</span>
                    <span className={styles.hint}>{t(v === "PASTOR_ONLY" ? "pastorOnlyHint" : "teamHint")}</span>
                  </span>
                </label>
              ))}
            </div>
          </fieldset>

          <div className={styles.group}>
            <label className={styles.option}>
              <input type="checkbox" checked={current.anonymous} onChange={(e) => setForm(withAnonymous(current, e.target.checked))} />
              <span className={styles.optionBody}>
                <span className={styles.optionTitle}>{t("anonymous")}</span>
                <span className={styles.hint}>{t("anonymousHint")}</span>
              </span>
            </label>
            <div>
              <label className={styles.option} aria-disabled={current.anonymous}>
                <input
                  type="checkbox"
                  checked={current.contactMe}
                  disabled={current.anonymous}
                  onChange={(e) => setForm(withContact(current, e.target.checked))}
                />
                <span className={styles.optionBody}>
                  <span className={styles.optionTitle}>{t("contactMe")}</span>
                  <span className={styles.hint}>{current.anonymous ? t("contactMeOff") : t("contactMeHint")}</span>
                </span>
              </label>
              {current.contactMe && !current.anonymous ? (
                <div className={styles.sub}>
                  <span className={styles.label}>{t("channel")}</span>
                  <div className="segmented" role="radiogroup" aria-label={t("channel")}>
                    {(["CALL", "WHATSAPP"] as const).map((c) => (
                      <button
                        key={c}
                        type="button"
                        role="radio"
                        className="chip"
                        aria-checked={current.contactChannel === c}
                        onClick={() => patch({ contactChannel: c })}
                      >
                        {t(c === "CALL" ? "call" : "whatsapp")}
                      </button>
                    ))}
                  </div>
                </div>
              ) : null}
            </div>
            <div>
              <label className={styles.option}>
                <input type="checkbox" checked={current.shareOnWall} onChange={(e) => setForm(withWall(current, e.target.checked))} />
                <span className={styles.optionBody}>
                  <span className={styles.optionTitle}>{t("shareOnWall")}</span>
                  <span className={styles.hint}>{t("shareOnWallHint")}</span>
                </span>
              </label>
              {current.shareOnWall ? (
                <div className={styles.sub}>
                  <label className={styles.label} htmlFor="priere-mur">
                    {t("wallText")}
                  </label>
                  <textarea
                    id="priere-mur"
                    className={styles.textarea}
                    style={{ minHeight: 100 }}
                    value={current.wallText}
                    maxLength={WALL_TEXT_MAX + 40}
                    onChange={(e) => patch({ wallText: e.target.value, wallEdited: true })}
                  />
                  <span className={`${styles.counter} ${current.wallText.length > WALL_TEXT_MAX ? styles.counterOver : ""}`}>
                    {t("counter", { count: current.wallText.length, max: WALL_TEXT_MAX })}
                  </span>
                  <span className={styles.hint}>{t("wallTextHint", { max: WALL_TEXT_MAX })}</span>
                  <label className={styles.confirm}>
                    <input type="checkbox" checked={current.wallAnonymous} onChange={(e) => patch({ wallAnonymous: e.target.checked })} />
                    {t("wallAnonymous")}
                  </label>
                </div>
              ) : null}
            </div>
          </div>

          {error ? (
            <p className={styles.error} role="alert">
              {error}
            </p>
          ) : null}

          <div className={styles.actions}>
            <button type="submit" className="btn btn-primary btn-lg" disabled={busy}>
              {busy ? t("sending") : t("submit")}
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
