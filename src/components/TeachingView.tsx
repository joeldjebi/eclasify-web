"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { formatClock, formatDuration, formatRelative, seriesLabel } from "@/lib/format";
import { useMounted, usePlayer, useSession } from "@/lib/client/hooks";
import { play, setAudioOnly, skip, toggle } from "@/lib/client/player";
import { api } from "@/lib/client/session";
import { getLocalProgress } from "@/lib/client/storage";
import { resumePosition } from "@/lib/playback-rules";
import type { Teaching } from "@/lib/types";
import { Avatar, Cover } from "./Cover";
import { FollowButton, LikeButton, ShareButton } from "./Engagement";
import { Icon } from "./Icon";
import { SleepMenu, SpeedMenu } from "./player/Menus";
import { Seekbar } from "./player/Seekbar";
import { VideoHost } from "./player/VideoHost";
import styles from "./TeachingView.module.css";

export function TeachingView({ teaching: initial, upNext }: { teaching: Teaching; upNext: Teaching[] }) {
  const s = useSession();
  const p = usePlayer();
  const mounted = useMounted();
  const [t, setT] = useState(initial);
  const [preacherFollowed, setPreacherFollowed] = useState<boolean | null>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const isCurrent = p.current?.id === t.id;
  const isVideo = t.mediaKind === "VIDEO";
  const showVideo = isCurrent && p.mode === "video";

  // Fidèle connecté : état personnel (J'aime) et abonnement au pasteur
  useEffect(() => {
    if (s.status !== "authenticated") return;
    let alive = true;
    api<Teaching>(`catalog/teachings/${initial.id}`)
      .then((fresh) => alive && setT((old) => ({ ...old, likedByMe: fresh.likedByMe, likeCount: fresh.likeCount })))
      .catch(() => undefined);
    if (initial.preacher) {
      api<{ followedByMe: boolean }>(`catalog/preachers/${initial.preacher.id}`)
        .then((pr) => alive && setPreacherFollowed(pr.followedByMe))
        .catch(() => undefined);
    }
    return () => {
      alive = false;
    };
  }, [s.status, initial.id, initial.preacher]);

  const local = mounted ? getLocalProgress(t.id) : null;
  const resumeAt = local ? resumePosition(local.positionSec, local.durationSec ?? t.durationSec) : 0;

  const start = () => void play(t, { queue: upNext });
  const fullscreen = () => {
    const el = stageRef.current;
    if (!el) return;
    if (document.fullscreenElement) void document.exitFullscreen();
    else void el.requestFullscreen?.().catch(() => undefined);
  };

  const org = t.branch.organization;
  const hasMedia = !!t.mediaKind;

  return (
    <div className={styles.layout}>
      <div className={styles.mainCol}>
        <div className={`${styles.stage} ${isVideo ? styles.stageVideo : styles.stageAudio}`} ref={stageRef}>
          {isVideo ? (
            <div className={styles.screen}>
              {showVideo ? (
                <VideoHost priority={2} className={styles.videoHost} />
              ) : (
                <button type="button" className={styles.poster} onClick={isCurrent ? () => void setAudioOnly(false) : start} aria-label={`Regarder : ${t.title}`}>
                  <Cover src={t.coverWideUrl ?? t.coverUrl} title={t.title} ratio="wide" priority rounded={false} />
                  <span className={styles.bigPlay}>
                    <Icon name="play" size={34} />
                  </span>
                  {isCurrent ? <span className={styles.posterNote}>Lecture en audio seul · toucher pour revoir l&apos;image</span> : null}
                </button>
              )}
            </div>
          ) : (
            <div className={styles.audioArt}>
              <Cover src={t.coverUrl ?? t.coverWideUrl} title={t.title} priority />
            </div>
          )}

          {hasMedia ? (
            <div className={styles.deck}>
              {isCurrent ? (
                <>
                  <Seekbar dark />
                  <div className={styles.deckRow}>
                    <div className={styles.deckSide}>
                      <SpeedMenu up={false} />
                      <SleepMenu up={false} />
                    </div>
                    <div className={styles.deckMain}>
                      <button type="button" className={styles.round} onClick={() => skip(-15)} aria-label="Reculer de 15 secondes">
                        <Icon name="back15" size={24} />
                      </button>
                      <button type="button" className={styles.playBig} onClick={toggle} aria-label={p.playing ? "Pause" : "Lecture"}>
                        <Icon name={p.playing ? "pause" : "play"} size={28} />
                      </button>
                      <button type="button" className={styles.round} onClick={() => skip(15)} aria-label="Avancer de 15 secondes">
                        <Icon name="fwd15" size={24} />
                      </button>
                    </div>
                    <div className={`${styles.deckSide} ${styles.deckRight}`}>
                      {isVideo ? (
                        <>
                          <button
                            type="button"
                            className={styles.round}
                            onClick={() => void setAudioOnly(p.mode === "video")}
                            aria-pressed={p.mode === "audio"}
                            aria-label={p.mode === "audio" ? "Revoir l'image" : "Audio seul (économise les données)"}
                            title={p.mode === "audio" ? "Revoir l'image" : "Audio seul"}
                          >
                            <Icon name={p.mode === "audio" ? "video" : "headphones"} size={20} />
                          </button>
                          {showVideo ? (
                            <button type="button" className={styles.round} onClick={fullscreen} aria-label="Plein écran">
                              <Icon name="expand" size={20} />
                            </button>
                          ) : null}
                        </>
                      ) : null}
                    </div>
                  </div>
                </>
              ) : (
                <div className={styles.startRow}>
                  <button type="button" className="btn btn-gold btn-lg" onClick={start}>
                    <Icon name="play" size={18} />
                    {resumeAt > 0 ? `Reprendre à ${formatClock(resumeAt)}` : isVideo ? "Regarder" : "Écouter"}
                  </button>
                  {isVideo ? (
                    <button type="button" className={`btn ${styles.softDark}`} onClick={() => void play(t, { queue: upNext, audioOnly: true })}>
                      <Icon name="headphones" size={18} /> Audio seul
                    </button>
                  ) : null}
                  <span className={styles.lightNote}>
                    {t.durationSec ? formatDuration(t.durationSec) : ""}
                    {isVideo ? " · la vidéo ne démarre jamais seule" : " · audio léger"}
                  </span>
                </div>
              )}
            </div>
          ) : (
            <p className={styles.lightNote}>Le fichier de ce message arrive bientôt.</p>
          )}
        </div>

        <div className={styles.info}>
          {t.series ? (
            <Link href={`/serie/${t.series.id}`} className={styles.series}>
              {seriesLabel(t.series.type)} · {t.series.title}
              {t.episodeNumber ? ` · Épisode ${t.episodeNumber}` : ""}
            </Link>
          ) : null}
          <h1 className={styles.title}>{t.title}</h1>
          <p className="muted">
            {[formatRelative(t.publishedAt), t.branch.city ?? t.branch.name, t.themes.map((th) => th.name).join(", ")].filter(Boolean).join(" · ")}
          </p>

          <div className={styles.actions}>
            <LikeButton teachingId={t.id} liked={t.likedByMe} count={t.likeCount} onChange={(liked, likeCount) => setT((o) => ({ ...o, likedByMe: liked, likeCount }))} />
            <ShareButton teachingId={t.id} title={t.title} />
            <a href="#commentaires-section" className={styles.action}>
              <Icon name="comment" size={20} />
              {t.commentCount > 0 ? t.commentCount : "Commenter"}
            </a>
            <Link href={`/semer/${t.id}`} className="btn btn-gold">
              <Icon name="seed" size={18} /> Semer
            </Link>
          </div>

          <div className={styles.preacher}>
            {t.preacher ? (
              <Link href={`/p/${t.preacher.id}`} className={styles.preacherLink}>
                <Avatar src={t.preacher.avatarUrl} name={t.preacher.name} size={48} />
                <span>
                  <strong>{t.preacher.name}</strong>
                  <span className="muted">{t.preacher.title ?? "Prédicateur"}</span>
                </span>
              </Link>
            ) : null}
            <Link href={`/e/${org.slug}`} className={styles.preacherLink}>
              <Avatar src={org.logoUrl} name={org.acronym ?? org.name} size={t.preacher ? 32 : 48} />
              <span>
                <strong>
                  {org.name} <Icon name="checkBadge" size={14} className="gold-text" title="Église vérifiée" />
                </strong>
                <span className="muted">{t.branch.name}</span>
              </span>
            </Link>
            {t.preacher ? (
              <span className={styles.follow}>
                <FollowButton kind="preachers" id={t.preacher.id} followed={preacherFollowed ?? false} small />
              </span>
            ) : null}
          </div>

          {t.description || t.bibleReferences.length > 0 ? (
            <details className={styles.desc} open>
              <summary>Description</summary>
              {t.bibleReferences.length > 0 ? (
                <p className={styles.refs}>
                  {t.bibleReferences.map((r) => (
                    <span key={r} className="chip">
                      {r}
                    </span>
                  ))}
                </p>
              ) : null}
              {t.description ? <p className={styles.descText}>{t.description}</p> : null}
            </details>
          ) : null}
        </div>
      </div>
    </div>
  );
}
