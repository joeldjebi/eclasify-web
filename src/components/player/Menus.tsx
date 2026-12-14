"use client";
import { useEffect, useRef, useState } from "react";
import { setRate, setSleep } from "@/lib/client/player";
import { usePlayer } from "@/lib/client/hooks";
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
  const p = usePlayer();
  return (
    <Popover label={`Vitesse de lecture : ${p.rate}×`} button={<span className={styles.speedLabel}>{String(p.rate).replace(".", ",")}×</span>} up={up}>
      {(close) => (
        <>
          <p className={styles.popTitle}>Vitesse</p>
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
              {String(s).replace(".", ",")}×{s === 1 ? " (normale)" : ""}
              {p.rate === s ? <Icon name="check" size={16} /> : null}
            </button>
          ))}
        </>
      )}
    </Popover>
  );
}

export function SleepMenu({ up = true }: { up?: boolean }) {
  const p = usePlayer();
  const active = !!p.sleep;
  const opts: { label: string; value: number | "episode" | null }[] = [
    { label: "Désactivé", value: null },
    { label: "5 minutes", value: 5 },
    { label: "15 minutes", value: 15 },
    { label: "30 minutes", value: 30 },
    { label: "45 minutes", value: 45 },
    { label: "1 heure", value: 60 },
    { label: "Fin du message", value: "episode" },
  ];
  const current = p.sleep === null ? null : p.sleep.kind === "episode" ? "episode" : p.sleep.minutes;
  return (
    <Popover
      label={active ? "Minuteur de sommeil actif" : "Minuteur de sommeil"}
      button={<Icon name="timer" size={20} className={active ? styles.activeIcon : undefined} />}
      up={up}
    >
      {(close) => (
        <>
          <p className={styles.popTitle}>Minuteur de sommeil</p>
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
