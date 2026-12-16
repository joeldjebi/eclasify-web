"use client";
import { useEffect, useRef, useState } from "react";
import { formatClock } from "@/lib/format";
import { canRecord, RecordingError, startRecording, type RecorderHandle, type Recording } from "@/lib/client/recorder";
import { MAX_RECORD_SEC, MIN_RECORD_SEC, type MediaFormat } from "@/lib/testimony";
import { Icon } from "../Icon";
import { useImpactT } from "./useImpactT";
import styles from "./Impact.module.css";

export interface RecordedMedia extends Recording {
  /** Lien local pour la réécoute avant envoi */
  url: string;
}

/**
 * Enregistrement d'une note vocale (2 min) ou d'une vidéo verticale (90 s) avec le micro ou la
 * caméra du navigateur. Après l'enregistrement, le fidèle peut réécouter / revoir avant d'envoyer.
 */
export function MediaRecorderPanel({
  format,
  value,
  onChange,
}: {
  format: MediaFormat;
  value: RecordedMedia | null;
  onChange: (v: RecordedMedia | null) => void;
}) {
  const t = useImpactT();
  const [phase, setPhase] = useState<"idle" | "starting" | "recording">("idle");
  const [elapsed, setElapsed] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const handle = useRef<RecorderHandle | null>(null);
  const liveRef = useRef<HTMLVideoElement>(null);
  const urlRef = useRef<string | null>(null);
  const max = MAX_RECORD_SEC[format];

  // Libère le micro / la caméra et l'adresse locale en quittant
  useEffect(
    () => () => {
      handle.current?.cancel();
      if (urlRef.current) URL.revokeObjectURL(urlRef.current);
    },
    [],
  );

  const finish = async () => {
    const h = handle.current;
    if (!h) return;
    try {
      const rec = await h.stop();
      handle.current = null;
      setPhase("idle");
      if (rec.durationSec < MIN_RECORD_SEC) {
        setError(t("recTooShort", { min: MIN_RECORD_SEC }));
        return;
      }
      if (urlRef.current) URL.revokeObjectURL(urlRef.current);
      const url = URL.createObjectURL(rec.blob);
      urlRef.current = url;
      onChange({ ...rec, url });
    } catch {
      handle.current = null;
      setPhase("idle");
      setError(t("recFailed"));
    }
  };

  const begin = async () => {
    setError(null);
    if (!canRecord()) {
      setError(t("recUnsupported"));
      return;
    }
    setPhase("starting");
    setElapsed(0);
    try {
      const h = await startRecording(format, { onTick: setElapsed, onLimit: () => void finishSoon() });
      handle.current = h;
      setPhase("recording");
      if (format === "VIDEO" && liveRef.current) {
        liveRef.current.srcObject = h.stream;
        void liveRef.current.play().catch(() => undefined);
      }
    } catch (e) {
      setPhase("idle");
      setError(e instanceof RecordingError && e.code === "denied" ? t("recDenied") : e instanceof RecordingError && e.code === "unsupported" ? t("recUnsupported") : t("recFailed"));
    }
  };
  // La limite de durée arrête l'enregistreur : on récupère alors le résultat
  const finishSoon = () => setTimeout(() => void finish(), 0);

  const retake = () => {
    if (urlRef.current) URL.revokeObjectURL(urlRef.current);
    urlRef.current = null;
    onChange(null);
    setError(null);
  };

  return (
    <div className={styles.recorder} data-testid="recorder" data-format={format}>
      <p className={styles.recorderLimit}>{t(`limit${format}`)}</p>

      {format === "VIDEO" && phase !== "idle" ? (
        <div className={styles.liveFrame}>
          <video ref={liveRef} muted playsInline className={styles.liveVideo} aria-label={t("livePreview")} />
        </div>
      ) : null}

      {value && phase === "idle" ? (
        <div className={styles.review}>
          <p className={styles.reviewTitle}>{t(`review${format}`)}</p>
          {format === "VIDEO" ? (
            <video src={value.url} controls playsInline className={styles.reviewVideo} data-testid="review-player" />
          ) : (
            <audio src={value.url} controls className={styles.reviewAudio} data-testid="review-player" />
          )}
          <button type="button" className="btn btn-ghost btn-sm" onClick={retake}>
            <Icon name="trash" size={16} /> {t("retake")}
          </button>
        </div>
      ) : null}

      {!value && phase === "idle" ? (
        <button type="button" className={`btn btn-soft ${styles.recBtn}`} onClick={() => void begin()}>
          <Icon name={format === "VIDEO" ? "video" : "mic"} size={20} /> {t("record")}
        </button>
      ) : null}

      {phase === "starting" ? <p className={styles.hint}>{t("recStarting")}</p> : null}

      {phase === "recording" ? (
        <div className={styles.recording} role="status">
          <span className={styles.recDot} aria-hidden="true" />
          <span className={styles.recTime} aria-live="off">
            {formatClock(Math.floor(elapsed))} / {formatClock(max)}
          </span>
          <button type="button" className="btn btn-primary btn-sm" onClick={() => void finish()}>
            {t("recStop")}
          </button>
        </div>
      ) : null}

      {error ? (
        <p className={styles.notice} role="status">
          {error}
        </p>
      ) : null}
    </div>
  );
}
