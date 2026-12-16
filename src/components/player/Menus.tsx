"use client";
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";
import { setDataMode, setRate, setSleep } from "@/lib/client/player";
import { usePlayer } from "@/lib/client/hooks";
import { DATA_MODES, type DataMode } from "@/lib/client/hls-rules";
import { SPEEDS } from "@/lib/playback-rules";
import { Icon } from "../Icon";
import styles from "./Player.module.css";

/** Petit menu déroulant accessible (Échap pour fermer, clic extérieur). */
export function Popover({
  label,
  title,
  button,
  children,
  align = "right",
  up = true,
}: {
  label: string;
  /** Info-bulle facultative du bouton. */
  title?: string;
  button: React.ReactNode;
  children: (close: () => void) => React.ReactNode;
  align?: "left" | "right";
  up?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const onDoc = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", onDoc);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDoc);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);
  return (
    <div className={styles.popWrap} ref={ref}>
      <button type="button" className={styles.popBtn} aria-label={label} title={title} aria-expanded={open} onClick={() => setOpen((o) => !o)}>
        {button}
      </button>
      {open ? (
        <div className={`${styles.pop} ${align === "left" ? styles.popLeft : ""} ${up ? styles.popUp : styles.popDown}`} role="menu">
          {children(() => setOpen(false))}
        </div>
      ) : null}
    </div>
  );
}

export function SpeedMenu({ up = true }: { up?: boolean }) {
  const t = useTranslations("Player");
  const locale = useLocale();
  const p = usePlayer();
  // Séparateur décimal de la langue : « 1,5× » / « 1.5× »
  const rate = (r: number) => `${new Intl.NumberFormat(locale).format(r)}×`;
  return (
    <Popover label={t("speedLabel", { rate: rate(p.rate) })} button={<span className={styles.speedLabel}>{rate(p.rate)}</span>} up={up}>
      {(close) => (
        <>
          <p className={styles.popTitle}>{t("speed")}</p>
          {SPEEDS.map((s) => (
            <button
              key={s}
              type="button"
              role="menuitemradio"
              aria-checked={p.rate === s}
              className={styles.popItem}
              onClick={() => {
                setRate(s);
                close();
              }}
            >
              {s === 1 ? t("speedNormal", { rate: rate(s) }) : rate(s)}
              {p.rate === s ? <Icon name="check" size={16} /> : null}
            </button>
          ))}
        </>
      )}
    </Popover>
  );
}

export function SleepMenu({ up = true }: { up?: boolean }) {
  const t = useTranslations("Player");
  const p = usePlayer();
  const active = !!p.sleep;
  const opts: { label: string; value: number | "episode" | null }[] = [
    { label: t("sleepOff"), value: null },
    ...[5, 15, 30, 45].map((m) => ({ label: t("sleepMinutes", { count: m }), value: m })),
    { label: t("sleepHour"), value: 60 },
    { label: t("sleepEpisode"), value: "episode" },
  ];
  const current = p.sleep === null ? null : p.sleep.kind === "episode" ? "episode" : p.sleep.minutes;
  return (
    <Popover
      label={active ? t("sleepActive") : t("sleep")}
      button={<Icon name="timer" size={20} className={active ? styles.activeIcon : undefined} />}
      up={up}
    >
      {(close) => (
        <>
          <p className={styles.popTitle}>{t("sleep")}</p>
          {opts.map((o) => (
            <button
              key={String(o.value)}
              type="button"
              role="menuitemradio"
              aria-checked={current === o.value}
              className={styles.popItem}
              onClick={() => {
                setSleep(o.value);
                close();
              }}
            >
              {o.label}
              {current === o.value ? <Icon name="check" size={16} /> : null}
            </button>
          ))}
        </>
      )}
    </Popover>
  );
}

/** Auto / Économie / Qualité max : réglage mémorisé, appliqué tout de suite à la lecture. */
export function DataSaverMenu({ up = true, align = "right" }: { up?: boolean; align?: "left" | "right" }) {
  const t = useTranslations("Player");
  const p = usePlayer();
  const saver = p.dataMode === "saver";
  const now = p.level ? (p.level.height ? t("levelVideo", { height: p.level.height }) : t("levelAudio", { kbps: Math.round(p.level.bitrate / 1000) })) : null;
  return (
    <Popover
      label={t("dataSaver")}
      title={t("dataSaver")}
      button={<Icon name="gauge" size={20} className={saver ? styles.activeIcon : undefined} />}
      up={up}
      align={align}
    >
      {(close) => (
        <>
          <p className={styles.popTitle}>{t("dataSaver")}</p>
          {DATA_MODES.map((m: DataMode) => (
            <button
              key={m}
              type="button"
              role="menuitemradio"
              aria-checked={p.dataMode === m}
              className={styles.popItem}
              onClick={() => {
                setDataMode(m);
                close();
              }}
            >
              <span className={styles.popItemText}>
                {t(`dataMode_${m}`)}
                <span className={styles.popItemHint}>{t(`dataModeHint_${m}`)}</span>
              </span>
              {p.dataMode === m ? <Icon name="check" size={16} /> : null}
            </button>
          ))}
          {now ? <p className={styles.popNote}>{t("levelNow", { level: now })}</p> : null}
        </>
      )}
    </Popover>
  );
}
