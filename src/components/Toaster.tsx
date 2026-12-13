"use client";
import { useSyncExternalStore } from "react";
import { dismissToast, getServerToast, getToast, subscribeToast } from "@/lib/client/toast";
import { usePlayer } from "@/lib/client/hooks";
import styles from "./Toaster.module.css";

/** Bannière en haut, arrondie et floutée (une seule à la fois). */
export function Toaster() {
  const t = useSyncExternalStore(subscribeToast, getToast, getServerToast);
  const p = usePlayer();
  const text = t?.text ?? p.notice;
  return (
    <div className={styles.wrap} aria-live="polite" role="status">
      {text ? (
        <div className={styles.toast} key={t?.id ?? text}>
          <span>{text}</span>
          {t?.action ? (
            <button
              type="button"
              className={styles.action}
              onClick={() => {
                t.action?.run();
                dismissToast();
              }}
            >
              {t.action.label}
            </button>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
