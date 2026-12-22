"use client";
/* eslint-disable @next/next/no-img-element -- fond flouté de la pochette (lien signé déjà redimensionné) */
import { dubbedVersions } from "@/lib/audio-tracks";
import { useLocale, useTranslations } from "next-intl";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { actionLabel, formatClock, formatCount, formatDuration, formatRelative, seriesKind } from "@/lib/format";
import { useMounted, usePlayer, useSession } from "@/lib/client/hooks";
import { pause, play, setAudioOnly, skip, toggle } from "@/lib/client/player";
import { api } from "@/lib/client/session";
import { getLocalProgress } from "@/lib/client/storage";
import { resumePosition } from "@/lib/playback-rules";
import { teachingOwner } from "@/lib/servants";
import type { Teaching } from "@/lib/types";
import { ContentLangBadge } from "./ContentLangBadge";
import { Avatar, Cover, coverGradient } from "./Cover";
import { CountText, FollowButton, LikeButton, ShareButton } from "./Engagement";
import { Icon } from "./Icon";
import { ReportTeaching } from "./ReportTeaching";
import { HelpedButton } from "./impact/Impact";
import { TestimonyButton, TestimonyPromptCard, useTestimonyLauncher } from "./impact/TestimonyPrompt";
import { DataSaverMenu, SleepMenu, SpeedMenu } from "./player/Menus";
import { Seekbar } from "./player/Seekbar";
import { PipButton } from "./player/PipButton";
import { VideoHost } from "./player/VideoHost";
import styles from "./TeachingView.module.css";

export function TeachingView({ teaching: initial, upNext, followerCount = null }: { teaching: Teaching; upNext: Teaching[]; followerCount?: number | null }) {
  const s = useSession();
  const p = usePlayer();
  const mounted = useMounted();
  const tr = useTranslations("TeachingView");
  const tc = useTranslations("Common");
  const locale = useLocale();
  const [t, setT] = useState(initial);
  const [preacherFollowed, setPreacherFollowed] = useState<boolean | null>(null);
  const [expanded, setExpanded] = useState(false);
  const stageRef = useRef<HTMLDivElement>(null);
  const isCurrent = p.current?.id === t.id;
  // Vidéo YouTube : lecteur YouTube intégré, chargé seulement quand le fidèle lance la vidéo
  const youtubeId = t.youtube?.videoId ?? null;
  const [youtubeOn, setYoutubeOn] = useState(false);
  const isVideo = t.mediaKind === "VIDEO" || !!youtubeId;
  const showVideo = isCurrent && p.mode === "video";

  // Fidèle connecté : état personnel (J'aime) et abonnement au pasteur
  useEffect(() => {
    if (s.status !== "authenticated") return;
    let alive = true;
    api<Teaching>(`catalog/teachings/${initial.id}`)
      .then((fresh) => alive && setT((old) => ({ ...old, likedByMe: fresh.likedByMe, likeCount: fresh.likeCount })))
      .catch(() => undefined);
    if (initial.preacher && !initial.servant) {
      api<{ followedByMe: boolean }>(`catalog/preachers/${initial.preacher.id}`)
        .then((pr) => alive && setPreacherFollowed(pr.followedByMe))
        .catch(() => undefined);
    }
    return () => {
      alive = false;
    };
  }, [s.status, initial.id, initial.preacher, initial.servant]);

  const local = mounted ? getLocalProgress(t.id) : null;
  const resumeAt = local ? resumePosition(local.positionSec, local.durationSec ?? t.durationSec) : 0;

  const startYoutube = () => {
    pause();
    setYoutubeOn(true);
  };
  const start = youtubeId ? startYoutube : () => void play(t, { queue: upNext });
  const fullscreen = () => {
    const el = stageRef.current;
    if (!el) return;
    if (document.fullscreenElement) void document.exitFullscreen();
    else void el.requestFullscreen?.().catch(() => undefined);
  };

  const org = t.branch.organization;
  const owner = teachingOwner(t);
  const hasMedia = !!t.mediaKind;
  const launcher = useTestimonyLauncher(t.id);

  return (
    <div className={styles.layout}>
      <div className={styles.mainCol}>
        <div className={`${styles.stage} ${isVideo ? styles.stageVideo : styles.stageAudio}`} ref={stageRef}
          style={!isVideo && !(t.coverUrl ?? t.coverWideUrl) ? { background: coverGradient(t.title) } : undefined}
        >
          {/* Fond flouté dérivé de la pochette (toute la scène audio, commandes comprises) */}
          {!isVideo && (t.coverUrl ?? t.coverWideUrl) ? <img src={(t.coverUrl ?? t.coverWideUrl)!} alt="" aria-hidden="true" className={styles.audioBlur} /> : null}
          {youtubeId ? (
            <div className={styles.screen}>
              {youtubeOn ? (
                <iframe
                  className={styles.videoHost}
                  src={`https://www.youtube-nocookie.com/embed/${youtubeId}?autoplay=1&rel=0&playsinline=1`}
                  title={tr("youtubeFrame", { title: t.title })}
                  allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
                  allowFullScreen
                  referrerPolicy="strict-origin-when-cross-origin"
                  style={{ border: 0, width: "100%", height: "100%" }}
                />
              ) : (
                <button type="button" className={styles.poster} onClick={startYoutube} aria-label={tr("watchTitle", { title: t.title })}>
                  <Cover src={t.coverWideUrl ?? t.coverUrl} title={t.title} ratio="wide" priority rounded={false} />
                  <span className={styles.bigPlay}>
                    <Icon name="play" size={34} />
                  </span>
                </button>
              )}
            </div>
          ) : isVideo ? (
            <div className={styles.screen}>
              {showVideo ? (
                <VideoHost priority={2} className={styles.videoHost} />
              ) : (
                <button type="button" className={styles.poster} onClick={isCurrent ? () => void setAudioOnly(false) : start} aria-label={tr("watchTitle", { title: t.title })}>
                  <Cover src={t.coverWideUrl ?? t.coverUrl} title={t.title} ratio="wide" priority rounded={false} />
                  <span className={styles.bigPlay}>
                    <Icon name="play" size={34} />
                  </span>
                  {isCurrent ? <span className={styles.posterNote}>{tr("audioOnlyNote")}</span> : null}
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

          {youtubeId ? (
            youtubeOn ? null : (
              <div className={styles.deck}>
                <div className={styles.startRow}>
                  <button type="button" className={`btn ${styles.startBtn}`} onClick={startYoutube}>
                    <Icon name="play" size={18} />
                    {tr("watch")}
                  </button>
                  <span className={styles.lightNote}>
                    {t.durationSec ? `${formatDuration(t.durationSec, locale)} · ` : ""}
                    {tr("youtubeNote")}
                  </span>
                </div>
              </div>
            )
          ) : hasMedia ? (
            <div className={styles.deck}>
              {isCurrent ? (
                <>
                  <Seekbar dark />
                  <div className={styles.deckRow}>
                    <div className={styles.deckSide}>
                      <SpeedMenu up={false} />
                      <SleepMenu up={false} />
                      {/* Vers le haut : le cadre du lecteur (overflow caché) couperait un menu qui descend */}
                      <DataSaverMenu align="left" />
                    </div>
                    <div className={styles.deckMain}>
                      <button type="button" className={styles.round} onClick={() => skip(-15)} aria-label={tr("back15")}>
                        <Icon name="back15" size={24} />
                      </button>
                      <button type="button" className={styles.playBig} onClick={toggle} aria-label={p.playing ? tr("pause") : tr("play")}>
                        <Icon name={p.playing ? "pause" : "play"} size={28} />
                      </button>
                      <button type="button" className={styles.round} onClick={() => skip(15)} aria-label={tr("fwd15")}>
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
                            aria-label={p.mode === "audio" ? tr("showVideo") : tr("audioOnlySaveData")}
                            title={p.mode === "audio" ? tr("showVideo") : tr("audioOnly")}
                          >
                            <Icon name={p.mode === "audio" ? "video" : "headphones"} size={20} />
                          </button>
                          <PipButton className={styles.round} size={20} />
                          {showVideo ? (
                            <button type="button" className={styles.round} onClick={fullscreen} aria-label={tr("fullscreen")}>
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
                    {resumeAt > 0 ? tr("resumeAt", { time: formatClock(resumeAt) }) : isVideo ? tr("watch") : tr("listen")}
                  </button>
                  {isVideo ? (
                    <button type="button" className={`btn ${styles.softDark}`} onClick={() => void play(t, { queue: upNext, audioOnly: true })}>
                      <Icon name="headphones" size={18} /> {tr("audioOnly")}
                    </button>
                  ) : null}
                  <span className={styles.lightNote}>
                    {t.durationSec ? formatDuration(t.durationSec, locale) : ""}
                    {` · ${isVideo ? tr("videoNeverAutoplays") : tr("lightAudio")}`}
                  </span>
                </div>
              )}
            </div>
          ) : (
            <p className={styles.lightNote}>{tr("fileSoon")}</p>
          )}
        </div>

        <div className={styles.info}>
          <h1 className={styles.title}>{t.title}</h1>
          <TestimonyPromptCard teachingId={t.id} onChoose={launcher.open} />
          {launcher.sheet}

          <div className={styles.ownerRow}>
            <div className={styles.owner}>
              <Link href={owner.href} className={styles.ownerAvatar} aria-label={tr("seeOwner", { name: owner.name })}>
                <Avatar src={owner.avatarUrl} name={owner.name} size={40} />
              </Link>
              <div className={styles.ownerText}>
                <Link href={owner.href} className={styles.ownerName}>
                  {owner.name}
                </Link>
                <span className={styles.ownerMeta}>
                  {owner.servant ? (
                    <>
                      <Link href={owner.href} className={styles.ownerChurch}>
                        {owner.servant.type.name}
                      </Link>
                      <Icon name="verified" size={13} filled className="verified" title={tr("verifiedServant")} />
                    </>
                  ) : (
                    <>
                      <Link href={`/e/${org.slug}`} className={styles.ownerChurch}>
                        {org.name}
                      </Link>
                      <Icon name="verified" size={13} filled className="verified" title={tr("verifiedChurch")} />
                    </>
                  )}
                  {followerCount !== null ? <span className={styles.ownerSubs}>· {tc("followers", { count: followerCount, n: formatCount(followerCount, locale) })}</span> : null}
                </span>
              </div>
              {t.preacher && !t.servant ? <FollowButton kind="preachers" id={t.preacher.id} followed={preacherFollowed ?? false} small /> : null}
              {/* Pas de semences pour un serviteur : l'argent ne pourrait pas être retiré */}
              {t.servant ? null : (
                <Link href={`/semer/${t.id}`} className="btn btn-primary btn-sm">
                  <Icon name="seed" size={18} /> {tr("sow")}
                </Link>
              )}
            </div>
            <div className={styles.actions}>
              <TestimonyButton teachingId={t.id} />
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
                  aria-label={actionLabel(tr("comment"), t.commentCount, tr("commentOne"), tr("commentMany"), locale)}
                  title={tr("comment")}
                >
                  <Icon name="comment" size={20} />
                  <CountText n={t.commentCount} />
                </a>
              ) : null}
            </div>
          </div>

          <section className={`${styles.desc} ${expanded ? styles.descOpen : ""}`} aria-label={tr("description")}>
            <p className={styles.descStats}>
              {t.genre && t.genre !== "MESSAGE" ? (
                <span className={styles.filmMeta}>
                  {tc(`genre.${t.genre}`)} · {tc(`ageRating.${t.ageRating ?? "ALL"}`)}{" "}
                </span>
              ) : null}
              <ContentLangBadge language={t.language} />{" "}
              {dubbedVersions(t).map((v) => (
                <span key={v.language} className="faint">
                  {tr(v.automatic ? "dubbedAutomatic" : "dubbed", { lang: v.language.toUpperCase() })}{" "}
                </span>
              ))}
              {t.subtitles && t.subtitles.length > 0 ? <span className="faint">{tr("subtitles", { langs: t.subtitles.map((s) => s.language.toUpperCase()).join(" · ") })} </span> : null}
              {[
                t.listenCount ? tc("listens", { count: t.listenCount, n: formatCount(t.listenCount, locale) }) : null,
                t.durationSec ? formatDuration(t.durationSec, locale) : null,
                t.mediaKind ? tc(`mediaKind.${t.mediaKind}`) : null,
                formatRelative(t.publishedAt, undefined, locale),
                t.servant ? null : t.branch.city ?? t.branch.name,
              ]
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
                {tc(`seriesType.${seriesKind(t.series.type)}`)} · {t.series.title}
                {t.episodeNumber ? ` · ${tr("episode", { n: t.episodeNumber })}` : ""}
              </Link>
            ) : null}
            <div className={styles.descBody} id="description-texte">
              {t.bibleReferences.length > 0 ? <p className={styles.refs}>{t.bibleReferences.join(" ; ")}</p> : null}
              {t.description ? <p className={styles.descText}>{t.description}</p> : null}
            </div>
            {t.description && t.description.length > 160 ? (
              <button type="button" className={styles.more} onClick={() => setExpanded((v) => !v)} aria-expanded={expanded} aria-controls="description-texte">
                {expanded ? tr("showLess") : tr("showMore")}
              </button>
            ) : null}
          </section>
          <ReportTeaching teachingId={t.id} />
        </div>
      </div>
    </div>
  );
}
