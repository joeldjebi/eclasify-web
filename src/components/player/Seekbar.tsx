"use client";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { formatClock } from "@/lib/format";
import { seek } from "@/lib/client/player";
import { usePlayerTime } from "@/lib/client/hooks";
import styles from "./Player.module.css";

/** Barre de progression accessible (curseur natif : clavier, lecteur d'écran). */
export function Seekbar({ compact = false, dark = false }: { compact?: boolean; dark?: boolean }) {
  const t = usePlayerTime();
  const tr = useTranslations("Player");
  const [drag, setDrag] = useState<number | null>(null);
  const dur = t.duration || 0;
  const pos = drag ?? t.position;
  const pct = dur ? (pos / dur) * 100 : 0;
  const buf = dur ? Math.min(100, (t.buffered / dur) * 100) : 0;
  return (
    <div className={`${styles.seek} ${compact ? styles.seekCompact : ""} ${dark ? styles.onDark : ""}`}>
      <span className={styles.time}>{formatClock(pos)}</span>
      <div className={styles.rangeWrap} style={{ ["--pct" as string]: `${pct}%`, ["--buf" as string]: `${buf}%` }}>
        <input
          type="range"
          className={styles.range}
          min={0}
          max={Math.max(1, Math.floor(dur))}
          step={1}
          value={Math.floor(pos)}
          aria-label={tr("position")}
          aria-valuetext={tr("positionValue", { position: formatClock(pos), duration: formatClock(dur) })}
          onChange={(e) => setDrag(Number(e.target.value))}
          onPointerUp={() => {
            if (drag !== null) seek(drag);
            setDrag(null);
          }}
          onKeyUp={() => {
            if (drag !== null) seek(drag);
            setDrag(null);
          }}
          onBlur={() => {
            if (drag !== null) seek(drag);
            setDrag(null);
          }}
        />
      </div>
      <span className={styles.time}>{formatClock(dur)}</span>
    </div>
  );
}

/** Fine ligne de progression (mini-lecteur mobile). */
export function ProgressLine() {
  const t = usePlayerTime();
  const pct = t.duration ? (t.position / t.duration) * 100 : 0;
  return (
    <span className={styles.line} aria-hidden="true">
      <span style={{ width: `${pct}%` }} />
    </span>
  );
}
