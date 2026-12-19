"use client";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { close, play, setVolume, skip, toggle, toggleMute } from "@/lib/client/player";
import { usePlayer } from "@/lib/client/hooks";
import { toast } from "@/lib/client/toast";
import { Cover } from "../Cover";
import { TestimonyPromptCard, TestimonyPromptWatcher, useTestimonyLauncher } from "../impact/TestimonyPrompt";
import { Icon } from "../Icon";
import { DataSaverMenu, SleepMenu, SpeedMenu } from "./Menus";
import { NowPlaying } from "./NowPlaying";
import { ProgressLine, Seekbar } from "./Seekbar";
import { PipButton } from "./PipButton";
import { AudioLangMenu } from "./AudioLang";
import { SubtitleBinder, SubtitleMenu } from "./Subtitles";
import { VideoHost } from "./VideoHost";
import styles from "./Player.module.css";

/**
 * Mini-lecteur façon Apple Musique : barre flottante translucide en bas du contenu (pochette,
 * titre, commandes fines au centre, progression fine, volume) ; sur mobile, au-dessus des onglets.
 * La pochette (ou le bouton ⤢) ouvre le lecteur plein écran.
 */
export function PlayerBar({ withTabBar = true }: { withTabBar?: boolean }) {
  const p = usePlayer();
  const tr = useTranslations("Player");
  const pathname = usePathname();
  const [full, setFull] = useState(false);
  const t = p.current;
  const launcher = useTestimonyLauncher(t?.id ?? "");
  if (!t) return null;
  const onPage = pathname === `/t/${t.id}`;
  const showMiniVideo = p.mode === "video" && !onPage && !full;

  const stop = () => {
    const snapshot = t;
    setFull(false);
    close();
    toast(tr("stopped"), { label: tr("undo"), run: () => void play(snapshot) });
  };

  return (
    <>
      <TestimonyPromptWatcher />
      <SubtitleBinder />
      {!full && !onPage ? (
        <div className={`${styles.promptFloat} ${withTabBar ? styles.promptFloatTabs : ""}`}>
          <TestimonyPromptCard teachingId={t.id} title={t.title} onChoose={launcher.open} />
        </div>
      ) : null}
      {launcher.sheet}
      <div className={`${styles.bar} ${withTabBar ? styles.barAboveTabs : ""}`} role="region" aria-label={tr("player")}>
        <div className={styles.mobileLine}>
          <ProgressLine />
        </div>
        <div className={styles.left}>
          {showMiniVideo ? (
            <Link href={`/t/${t.id}`} className={`${styles.thumb} ${styles.thumbVideo}`} aria-label={tr("open", { title: t.title })}>
              <VideoHost priority={1} className={styles.miniVideo} />
            </Link>
          ) : (
            <button type="button" className={styles.thumb} onClick={() => setFull(true)} aria-label={tr("openFull")}>
              <Cover src={t.coverUrl ?? t.coverWideUrl} title={t.title} rounded={false} />
            </button>
          )}
          <button type="button" className={styles.info} onClick={() => setFull(true)} aria-label={tr("openFullTitle", { title: t.title })}>
            <span className={styles.title}>{t.title}</span>
            <span className={styles.sub}>{t.preacher?.name ?? t.branch.organization.name}</span>
          </button>
        </div>

        <div className={styles.center}>
          <div className={styles.controls}>
            <button type="button" className={`${styles.ctl} ${styles.hideSm}`} onClick={() => skip(-15)} aria-label={tr("back15")}>
              <Icon name="back15" size={22} />
            </button>
            <button
              type="button"
              className={styles.mainBtn}
              onClick={toggle}
              aria-label={p.playing ? tr("pause") : tr("play")}
              data-loading={p.loading || undefined}
            >
              <Icon name={p.playing ? "pause" : "play"} size={24} filled />
            </button>
            <button type="button" className={`${styles.ctl} ${styles.hideSm}`} onClick={() => skip(15)} aria-label={tr("forward15")}>
              <Icon name="fwd15" size={22} />
            </button>
          </div>
          <div className={styles.hideSm}>
            <Seekbar compact />
          </div>
        </div>

        <div className={styles.right}>
          <span className={styles.hideMd}>
            <SpeedMenu />
          </span>
          <span className={styles.hideMd}>
            <AudioLangMenu />
          </span>
          <span className={styles.hideMd}>
            <SubtitleMenu />
          </span>
          <span className={styles.hideMd}>
            <SleepMenu />
          </span>
          <span className={styles.hideMd}>
            <DataSaverMenu />
          </span>
          <span className={`${styles.volume} ${styles.hideMd}`}>
            <button type="button" className={styles.ctl} onClick={toggleMute} aria-label={p.muted ? tr("unmute") : tr("mute")}>
              <Icon name={p.muted || p.volume === 0 ? "mute" : "volume"} size={18} />
            </button>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={p.muted ? 0 : p.volume}
              onChange={(e) => setVolume(Number(e.target.value))}
              aria-label={tr("volume")}
              className={styles.volRange}
              style={{ ["--vol" as string]: `${(p.muted ? 0 : p.volume) * 100}%` }}
            />
          </span>
          <PipButton className={`${styles.ctl} ${styles.hideSm}`} />
          <button type="button" className={`${styles.ctl} ${styles.hideSm}`} onClick={() => setFull(true)} aria-label={tr("fullScreen")}>
            <Icon name="expand" size={18} />
          </button>
          <button type="button" className={styles.ctl} onClick={stop} aria-label={tr("stop")}>
            <Icon name="close" size={18} />
          </button>
        </div>
        {p.error ? <p className={styles.softError}>{p.error}</p> : null}
      </div>
      {full ? <NowPlaying onClose={() => setFull(false)} onStop={stop} /> : null}
    </>
  );
}
