"use client";
/* eslint-disable @next/next/no-img-element -- pochettes signées déjà redimensionnées par l'API (voir Cover.tsx) */
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";
import type { Locale } from "@/i18n/config";
import { rt, runtimeLocale, type Translate } from "@/i18n/runtime";
import { formatClock, formatCount, formatRelative } from "@/lib/format";
import { messageOf } from "@/lib/errors";
import { api } from "@/lib/client/session";
import { getDeviceId } from "@/lib/client/storage";
import { toast } from "@/lib/client/toast";
import { SITE_URL } from "@/lib/config";
import type { Teaching } from "@/lib/types";
import { ContentLangBadge } from "../ContentLangBadge";
import { teachingOwner } from "@/lib/servants";
import { Cover } from "../Cover";
import { useRequireAuth } from "../Engagement";
import { Icon } from "../Icon";
import { PlayButton } from "../PlayButton";
import styles from "./Feed.module.css";

/** Auditeurs de la période (éléments de classement) : repli quand `listenCount` est absent. */
function listenersOf(t: Teaching): number | null {
  const m = (t as Teaching & { metrics?: { listeners?: number } }).metrics;
  return typeof m?.listeners === "number" ? m.listeners : null;
}

/** Traducteur à clés complètes pour les fonctions pures ci-dessous (dans un composant). */
export function useFullTranslator(): Translate {
  const t = useTranslations();
  return (key, values) => t(key as never, values as never);
}

/**
 * Audience d'un message : « 1,2 k écoutes » (écoutes qualifiées depuis la publication, `listenCount`),
 * rien à 0 écoute. Sans `listenCount` (API plus ancienne) : auditeurs du classement, sinon J'aime.
 * `tr` / `locale` : traducteur et langue (par défaut ceux du navigateur, pour les tests).
 */
export function audienceLabel(t: Teaching, tr: Translate = rt, locale: Locale = runtimeLocale()): string {
  const count = (key: string, n: number) => tr(key, { count: n, n: formatCount(n, locale) });
  if (typeof t.listenCount === "number") return count("Common.listens", t.listenCount);
  const l = listenersOf(t);
  if (l !== null) return count("Common.listens", l);
  return t.likeCount > 0 ? count("VideoCard.likes", t.likeCount) : "";
}

/** Ligne « 1,2 k écoutes · il y a 3 jours » (date seule à 0 écoute). */
export function statsLine(t: Teaching, now?: Date, tr: Translate = rt, locale: Locale = runtimeLocale()): string {
  return [audienceLabel(t, tr, locale), formatRelative(t.publishedAt, now, locale)].filter(Boolean).join(" · ");
}

/** Vignette 16:9 : pochette large, sinon pochette carrée centrée sur une version floutée d'elle-même. */
export function Thumb({ t, priority = false }: { t: Teaching; priority?: boolean }) {
  if (t.coverWideUrl) return <Cover src={t.coverWideUrl} title={t.title} ratio="wide" priority={priority} rounded={false} />;
  if (t.coverUrl) {
    return (
      <div className={styles.blurThumb}>
        <img src={t.coverUrl} alt="" aria-hidden="true" className={styles.blurBg} loading="lazy" decoding="async" />
        <img src={t.coverUrl} alt="" className={styles.blurFg} loading={priority ? "eager" : "lazy"} decoding="async" />
      </div>
    );
  }
  return <Cover title={t.title} ratio="wide" rounded={false} />;
}

/** Menu « … » d'une carte : J'aime, Partager, Voir le pasteur, Voir l'église. */
export function CardMenu({ t }: { t: Teaching }) {
  const [open, setOpen] = useState(false);
  const [liked, setLiked] = useState(t.likedByMe);
  const ref = useRef<HTMLDivElement>(null);
  const requireAuth = useRequireAuth();
  const tr = useTranslations("VideoCard");
  const tc = useTranslations("Common");
  useEffect(() => {
    if (!open) return;
    const onDoc = (e: MouseEvent) => ref.current && !ref.current.contains(e.target as Node) && setOpen(false);
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", onDoc);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDoc);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const like = async () => {
    setOpen(false);
    if (!requireAuth(tr("signInToLike"))) return;
    const next = !liked;
    setLiked(next);
    try {
      const r = await api<{ likedByMe: boolean }>(`me/likes/${t.id}`, { method: next ? "PUT" : "DELETE", auth: true });
      setLiked(r.likedByMe);
      toast(r.likedByMe ? tr("addedToFavorites") : tr("removedFromFavorites"));
    } catch (e) {
      setLiked(!next);
      toast(messageOf(e));
    }
  };
  const share = async () => {
    setOpen(false);
    let url = `${SITE_URL}/t/${t.id}`;
    const canNative = typeof navigator.share === "function";
    try {
      const r = await api<{ url: string }>(`catalog/teachings/${t.id}/shares`, {
        method: "POST",
        body: { channel: canNative ? "OTHER" : "COPY", deviceId: getDeviceId() },
      });
      url = r.url || url;
    } catch {
      // lien de la page
    }
    if (canNative) {
      try {
        await navigator.share({ title: t.title, text: tr("shareText", { title: t.title }), url });
      } catch {
        // partage annulé
      }
      return;
    }
    try {
      await navigator.clipboard.writeText(url);
      toast(tr("linkCopied"));
    } catch {
      window.prompt(tr("copyPrompt"), url);
    }
  };

  const org = t.branch.organization;
  return (
    <div className={styles.menuWrap} ref={ref} data-open={open || undefined}>
      <button type="button" className={styles.kebab} aria-label={tr("moreActions", { title: t.title })} aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
        <Icon name="more" size={20} strokeWidth={3.2} />
      </button>
      {open ? (
        <div className={styles.menu} role="menu">
          <button type="button" role="menuitem" className={styles.menuItem} onClick={() => void like()}>
            <Icon name="thumbUp" size={20} filled={liked} /> {liked ? tr("unlike") : tr("like")}
          </button>
          <button type="button" role="menuitem" className={styles.menuItem} onClick={() => void share()}>
            <Icon name="share" size={20} /> {tc("share")}
          </button>
          {t.servant ? (
            <Link role="menuitem" href={`/serviteurs/${t.servant.slug}`} className={styles.menuItem} prefetch={false}>
              <Icon name="user" size={20} /> {tr("viewServant")}
            </Link>
          ) : (
            <>
              {t.preacher ? (
                <Link role="menuitem" href={`/p/${t.preacher.id}`} className={styles.menuItem} prefetch={false}>
                  <Icon name="user" size={20} /> {tr("viewPastor")}
                </Link>
              ) : null}
              <Link role="menuitem" href={`/e/${org.slug}`} className={styles.menuItem} prefetch={false}>
                <Icon name="church" size={20} /> {tr("viewChurch")}
              </Link>
            </>
          )}
        </div>
      ) : null}
    </div>
  );
}

/**
 * Carte façon Apple TV : vignette 16:9 arrondie (durée, badge Audio, progression), bouton Lecture
 * rond au survol, titre sur deux lignes, « Pasteur · Église ✓ » en gris, écoutes et date ; menu « … ».
 * Aucune lecture automatique au survol (économie de données) : le bouton lance le lecteur global.
 */
export function VideoCard({ teaching: t, progress, priority, now, queue }: { teaching: Teaching; progress?: number; priority?: boolean; now?: Date; queue?: Teaching[] }) {
  const tv = useTranslations("VideoCard");
  const tc = useTranslations("Common");
  const full = useFullTranslator();
  const locale = useLocale();
  const owner = teachingOwner(t);
  const who = owner.name;
  const church = owner.meta;
  const href = `/t/${t.id}`;
  return (
    <article className={styles.card}>
      <div className={styles.thumbWrap}>
        <Link href={href} className={styles.thumb} prefetch={false} tabIndex={-1} aria-hidden="true">
          <Thumb t={t} priority={priority} />
          {t.mediaKind === "AUDIO" ? (
            <span className={styles.audioBadge}>
              <Icon name="headphones" size={13} /> {tc("mediaKind.AUDIO")}
            </span>
          ) : null}
          {t.durationSec ? <span className={`${styles.duration} ${progress ? styles.durationUp : ""}`}>{formatClock(t.durationSec)}</span> : null}
          {progress !== undefined && progress > 0 ? (
            <span className={styles.progress}>
              <span style={{ width: `${Math.min(100, Math.max(3, progress * 100))}%` }} />
            </span>
          ) : null}
        </Link>
        {t.mediaKind ? <PlayButton teaching={t} queue={queue} className={styles.cardPlay} size={16} /> : null}
      </div>
      <div className={styles.details}>
        <div className={styles.text}>
          <h3 className={styles.title}>
            <Link href={href} prefetch={false} title={t.title}>
              {t.title}
            </Link>
          </h3>
          <p className={styles.meta}>
            <Link href={owner.href} className={styles.ellipsis} prefetch={false} aria-label={tv("viewWho", { name: who })}>
              {who}
              {church ? ` · ${church}` : ""}
            </Link>
            <Icon name="verified" size={13} filled className="verified" title={tv("verified")} />
          </p>
          <p className={styles.meta}>
            {statsLine(t, now, full, locale)}
            <ContentLangBadge language={t.language} className={styles.langBadge} />
          </p>
        </div>
        <CardMenu t={t} />
      </div>
    </article>
  );
}

/** Carte fantôme pendant le chargement. */
export function SkeletonCard() {
  return (
    <div className={styles.card} aria-hidden="true" data-skeleton="">
      <div className={`${styles.thumb} ${styles.skel}`} />
      <div className={styles.details}>
        <div className={styles.text}>
          <span className={`${styles.skel} ${styles.skelLine}`} />
          <span className={`${styles.skel} ${styles.skelLine} ${styles.skelShort}`} />
        </div>
      </div>
    </div>
  );
}

/** Carte compacte (colonne « À suivre » de la page de lecture). */
export function CompactCard({ teaching: t, active = false, index }: { teaching: Teaching; active?: boolean; index?: number }) {
  const tc = useTranslations("Common");
  const full = useFullTranslator();
  const locale = useLocale();
  const owner = teachingOwner(t);
  return (
    <Link href={`/t/${t.id}`} className={styles.compact} prefetch={false} aria-current={active ? "true" : undefined}>
      {index !== undefined ? <span className={styles.compactIndex}>{active ? <Icon name="play" size={12} /> : index}</span> : null}
      <span className={styles.compactThumb}>
        <Thumb t={t} />
        {t.durationSec ? <span className={styles.duration}>{formatClock(t.durationSec)}</span> : null}
      </span>
      <span className={styles.compactText}>
        <span className={styles.compactTitle}>{t.title}</span>
        <span className={styles.metaSm}>
          <span className={styles.ellipsis}>
            {owner.name}
            {owner.meta ? ` · ${owner.meta}` : ""}
          </span>
          <Icon name="verified" size={12} filled className="verified" />
        </span>
        <span className={styles.metaSm}>
          {t.mediaKind === "AUDIO" ? `${tc("mediaKind.AUDIO")} · ` : ""}
          {statsLine(t, undefined, full, locale)}
          <ContentLangBadge language={t.language} className={styles.langBadge} />
        </span>
      </span>
    </Link>
  );
}
