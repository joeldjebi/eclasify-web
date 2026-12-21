"use client";
import { useTranslations } from "next-intl";
import { usePlayer } from "@/lib/client/hooks";
import { setAudioLang } from "@/lib/client/player";
import { audioTrackText, audioTracksOf } from "@/lib/audio-tracks";
import { Icon } from "../Icon";
import { Popover } from "./Menus";
import styles from "./Player.module.css";

/** Menu « Langue audio » : « Français (original) » / « English (doublé) » (ou « (doublage automatique) ») ; seulement s'il y a au moins deux pistes. */
export function AudioLangMenu({ up = true }: { up?: boolean }) {
  const t = useTranslations("Player.audioLang");
  const p = usePlayer();
  if (!p.current) return null;
  const tracks = audioTracksOf(p.current);
  if (tracks.length < 2) return null;
  const active = p.audioLang;
  return (
    <Popover label={t("menu")} button={<Icon name="globe" size={20} />} up={up}>
      {(close) => (
        <>
          <p className={styles.popTitle}>{t("menu")}</p>
          {tracks.map((tr) => (
            <button
              key={tr.language}
              type="button"
              role="menuitemradio"
              aria-checked={active === tr.language}
              className={styles.popItem}
              onClick={() => {
                void setAudioLang(tr.language);
                close();
              }}
            >
              {audioTrackText(tr, { original: t("original"), dubbed: t("dubbed"), automatic: t("automatic") })}
              {active === tr.language ? <Icon name="check" size={16} /> : null}
            </button>
          ))}
        </>
      )}
    </Popover>
  );
}
