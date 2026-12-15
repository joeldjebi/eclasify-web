"use client";
/* eslint-disable @next/next/no-img-element -- fond flouté de la pochette (lien signé déjà redimensionné) */
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { actionLabel, formatClock, formatDuration, formatListens, formatRelative, plural, seriesLabel } from "@/lib/format";
import { useMounted, usePlayer, useSession } from "@/lib/client/hooks";
import { play, setAudioOnly, skip, toggle } from "@/lib/client/player";
import { api } from "@/lib/client/session";
import { getLocalProgress } from "@/lib/client/storage";
import { resumePosition } from "@/lib/playback-rules";
import type { Teaching } from "@/lib/types";
import { Avatar, Cover, coverGradient } from "./Cover";
import { CountText, FollowButton, LikeButton, ShareButton } from "./Engagement";
import { Icon } from "./Icon";
import { HelpedButton } from "./impact/Impact";
import { SleepMenu, SpeedMenu } from "./player/Menus";
import { Seekbar } from "./player/Seekbar";
import { VideoHost } from "./player/VideoHost";
import styles from "./TeachingView.module.css";

export function TeachingView({ teaching: initial, upNext, followerCount = null }: { teaching: Teaching; upNext: Teaching[]; followerCount?: number | null }) {
  const s = useSession();
  const p = usePlayer();
  const mounted = useMounted();
  const [t, setT] = useState(initial);
  const [preacherFollowed, setPreacherFollowed] = useState<boolean | null>(null);
  const [expanded, setExpanded] = useState(false);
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
        <div className={`${styles.stage} ${isVideo ? styles.stageVideo : styles.stageAudio}`} ref={stageRef}
          style={!isVideo && !(t.coverUrl ?? t.coverWideUrl) ? { background: coverGradient(t.title) } : undefined}
        >
          {/* Fond flouté dérivé de la pochette (toute la scène audio, commandes comprises) */}
          {!isVideo && (t.coverUrl ?? t.coverWideUrl) ? <img src={(t.coverUrl ?? t.coverWideUrl)!} alt="" aria-hidden="true" className={styles.audioBlur} /> : null}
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
              <div className={styles.audioCover}>
                <Cover src={t.coverUrl ?? t.coverWideUrl} title={t.title} priority />
              </div>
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
                  <button type="button" className={`btn ${styles.startBtn}`} onClick={start}>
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
          <h1 className={styles.title}>{t.title}</h1>

          <div className={styles.ownerRow}>
            <div className={styles.owner}>
              <Link href={t.preacher ? `/p/${t.preacher.id}` : `/e/${org.slug}`} className={styles.ownerAvatar} aria-label={`Voir ${t.preacher?.name ?? org.name}`}>
                <Avatar src={t.preacher?.avatarUrl ?? org.logoUrl} name={t.preacher?.name ?? org.name} size={40} />
              </Link>
              <div className={styles.ownerText}>
                <Link href={t.preacher ? `/p/${t.preacher.id}` : `/e/${org.slug}`} className={styles.ownerName}>
                  {t.preacher?.name ?? org.name}
                </Link>
                <span className={styles.ownerMeta}>
                  <Link href={`/e/${org.slug}`} className={styles.ownerChurch}>
                    {org.name}
                  </Link>
                  <Icon name="verified" size={13} filled className="verified" title="Église vérifiée" />
                  {followerCount !== null ? <span className={styles.ownerSubs}>· {plural(followerCount, "abonné", "abonnés")}</span> : null}
                </span>
              </div>
              {t.preacher ? <FollowButton kind="preachers" id={t.preacher.id} followed={preacherFollowed ?? false} small /> : null}
              <Link href={`/semer/${t.id}`} className="btn btn-primary btn-sm">
                <Icon name="seed" size={18} /> Semer
              </Link>
            </div>
            <div className={styles.actions}>
              <HelpedButton />
              <LikeButton teachingId={t.id} liked={t.likedByMe} count={t.likeCount} onChange={(liked, likeCount) => setT((o) => ({ ...o, likedByMe: liked, likeCount }))} />
              <ShareButton
                teachingId={t.id}
                title={t.title}
                count={t.shareCount ?? 0}
                onShared={() => setT((o) => ({ ...o, shareCount: (o.shareCount ?? 0) + 1 }))}
              />
              {t.commentsEnabled ? (
                <a
                  href="#commentaires-section"
                  className={styles.action}
                  aria-label={actionLabel("Commenter", t.commentCount, "commentaire", "commentaires")}
                  title="Commenter"
                >
                  <Icon name="comment" size={20} />
                  <CountText n={t.commentCount} />
                </a>
              ) : null}
            </div>
          </div>

          <section className={`${styles.desc} ${expanded ? styles.descOpen : ""}`} aria-label="Description">
            <p className={styles.descStats}>
              {[formatListens(t.listenCount), t.durationSec ? formatDuration(t.durationSec) : null, t.mediaKind === "AUDIO" ? "Audio" : t.mediaKind === "VIDEO" ? "Vidéo" : null, formatRelative(t.publishedAt), t.branch.city ?? t.branch.name]
                .filter(Boolean)
                .join(" · ")}
              {t.themes.length > 0 ? (
                <>
                  {" "}
                  {t.themes.map((th) => (
                    <Link key={th.slug} href={`/theme/${th.slug}`} className={styles.tag}>
                      #{th.name.replace(/\s+/g, "")}
                    </Link>
                  ))}
                </>
              ) : null}
            </p>
            {t.series ? (
              <Link href={`/serie/${t.series.id}`} className={styles.series}>
                {seriesLabel(t.series.type)} · {t.series.title}
                {t.episodeNumber ? ` · Épisode ${t.episodeNumber}` : ""}
              </Link>
            ) : null}
            <div className={styles.descBody} id="description-texte">
              {t.bibleReferences.length > 0 ? <p className={styles.refs}>{t.bibleReferences.join(" ; ")}</p> : null}
              {t.description ? <p className={styles.descText}>{t.description}</p> : null}
            </div>
            {t.description && t.description.length > 160 ? (
              <button type="button" className={styles.more} onClick={() => setExpanded((v) => !v)} aria-expanded={expanded} aria-controls="description-texte">
                {expanded ? "Afficher moins" : "Afficher plus"}
              </button>
            ) : null}
          </section>
        </div>
      </div>
    </div>
  );
}
