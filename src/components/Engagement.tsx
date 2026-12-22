"use client";
import { useLocale, useTranslations } from "next-intl";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import { actionLabel, formatCount } from "@/lib/format";
import { messageOf } from "@/lib/errors";
import { useSession } from "@/lib/client/hooks";
import { patchCurrent, getPlayerState } from "@/lib/client/player";
import { api } from "@/lib/client/session";
import { getDeviceId } from "@/lib/client/storage";
import { toast } from "@/lib/client/toast";
import { SITE_URL } from "@/lib/config";
import { Icon } from "./Icon";
import { Popover } from "./player/Menus";
import styles from "./Engagement.module.css";

/** Redirige vers la connexion en gardant la page courante. */
export function useRequireAuth() {
  const s = useSession();
  const router = useRouter();
  const pathname = usePathname();
  return (reason: string) => {
    if (s.status === "authenticated") return true;
    toast(reason);
    router.push(`/connexion?next=${encodeURIComponent(pathname)}`);
    return false;
  };
}

export function LikeButton({
  teachingId,
  liked,
  count,
  onChange,
  dark = false,
}: {
  teachingId: string;
  liked: boolean;
  count: number;
  onChange?: (liked: boolean, count: number) => void;
  dark?: boolean;
}) {
  const requireAuth = useRequireAuth();
  const t = useTranslations("Engagement");
  const locale = useLocale();
  const [busy, setBusy] = useState(false);
  const click = async () => {
    if (!requireAuth(t("likeLogin"))) return;
    if (busy) return;
    const next = !liked;
    onChange?.(next, Math.max(0, count + (next ? 1 : -1)));
    setBusy(true);
    try {
      const r = await api<{ likedByMe: boolean; likeCount: number }>(`me/likes/${teachingId}`, {
        method: next ? "PUT" : "DELETE",
        auth: true,
      });
      onChange?.(r.likedByMe, r.likeCount);
      if (getPlayerState().current?.id === teachingId) patchCurrent({ likedByMe: r.likedByMe, likeCount: r.likeCount });
      if (r.likedByMe) toast(t("addedToFavorites"));
    } catch (e) {
      onChange?.(liked, count);
      toast(messageOf(e));
    } finally {
      setBusy(false);
    }
  };
  const label = actionLabel(t("like"), count, t("likeOne"), t("likeMany"), locale);
  return (
    <button
      type="button"
      className={`${styles.action} ${dark ? styles.dark : ""}`}
      aria-pressed={liked}
      aria-label={label}
      title={liked ? t("unlike") : t("like")}
      onClick={click}
    >
      <Icon name="heart" filled={liked} size={20} className={liked ? styles.liked : undefined} />
      <CountText n={count} />
    </button>
  );
}

/** Compteur visible d'une pastille (masqué à 0 : l'icône seule suffit). */
export function CountText({ n }: { n: number | null | undefined }) {
  const locale = useLocale();
  return n && n > 0 ? <span aria-hidden="true">{formatCount(n, locale)}</span> : null;
}

export function FollowButton({
  kind,
  id,
  followed,
  onChange,
  small = false,
}: {
  kind: "preachers" | "organizations";
  id: string;
  followed: boolean;
  onChange?: (followed: boolean, count?: number) => void;
  small?: boolean;
}) {
  const requireAuth = useRequireAuth();
  const t = useTranslations("Engagement");
  const [state, setState] = useState(followed);
  const [seen, setSeen] = useState(followed);
  if (followed !== seen) {
    setSeen(followed);
    setState(followed);
  }
  const click = async () => {
    if (!requireAuth(t("followLogin"))) return;
    const next = !state;
    setState(next);
    try {
      const r = await api<{ followedByMe: boolean; followerCount: number }>(`me/follows/${kind}/${id}`, {
        method: next ? "PUT" : "DELETE",
        auth: true,
      });
      setState(r.followedByMe);
      onChange?.(r.followedByMe, r.followerCount);
    } catch (e) {
      setState(!next);
      toast(messageOf(e));
    }
  };
  return (
    <button type="button" className={`btn ${state ? "btn-soft" : "btn-dark"} ${small ? "btn-sm" : ""}`} aria-pressed={state} onClick={click}>
      {state ? (
        <>
          <Icon name="check" size={16} /> {t("following")}
        </>
      ) : (
        t("follow")
      )}
    </button>
  );
}

/**
 * Partager : lien suivi créé par l'API (/s/<code>), sinon lien de la page.
 * `count` : partages déjà comptés ; `onShared` est appelé après chaque lien créé (compteur optimiste +1).
 */
export function ShareButton({
  teachingId,
  seriesId,
  seriesKind = "series",
  title,
  count = 0,
  onShared,
  dark = false,
  labelled = false,
}: {
  /** Message à partager… */
  teachingId?: string;
  /** …ou série / podcast (`seriesKind` : formulation du texte partagé) */
  seriesId?: string;
  seriesKind?: "series" | "podcast" | "drama";
  title: string;
  count?: number;
  onShared?: () => void;
  dark?: boolean;
  /** Bouton « Partager » avec son texte (ligne d'actions d'une page), sinon icône et compteur */
  labelled?: boolean;
}) {
  const t = useTranslations("Engagement");
  const locale = useLocale();
  const target = seriesId ? { path: `catalog/series/${seriesId}/shares`, page: `${SITE_URL}/serie/${seriesId}` } : { path: `catalog/teachings/${teachingId}/shares`, page: `${SITE_URL}/t/${teachingId}` };
  const fallback = target.page;
  const link = async (channel: "WHATSAPP" | "FACEBOOK" | "COPY" | "OTHER") => {
    try {
      const r = await api<{ url: string }>(target.path, {
        method: "POST",
        body: { channel, deviceId: getDeviceId() },
      });
      onShared?.();
      return r.url || fallback;
    } catch {
      return fallback;
    }
  };
  const text = seriesId ? t(seriesKind === "podcast" ? "shareTextPodcast" : "shareTextSeries", { title }) : t("shareText", { title });
  const native = async () => {
    const url = await link("OTHER");
    try {
      await navigator.share({ title, text, url });
    } catch {
      // Partage annulé : rien à signaler
    }
  };
  const copy = async () => {
    const url = await link("COPY");
    try {
      await navigator.clipboard.writeText(url);
      toast(t("linkCopied"));
    } catch {
      window.prompt(t("copyPrompt"), url);
    }
  };
  const open = async (channel: "WHATSAPP" | "FACEBOOK") => {
    // Fenêtre ouverte tout de suite (sinon bloquée), adresse complétée ensuite
    const w = window.open("about:blank", "_blank", "noopener");
    const url = await link(channel);
    const target =
      channel === "WHATSAPP"
        ? `https://wa.me/?text=${encodeURIComponent(`${text} : ${url}`)}`
        : `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url)}`;
    if (w) w.location.href = target;
    else window.location.assign(target);
  };
  const canNative = typeof navigator !== "undefined" && typeof navigator.share === "function";
  return (
    <Popover
      label={actionLabel(t("share"), count, t("shareOne"), t("shareMany"), locale)}
      title={t("share")}
      up={false}
      align="left"
      button={
        labelled ? (
          <span className="btn btn-soft">
            <Icon name="share" size={18} /> {t("share")}
          </span>
        ) : (
          <span className={`${styles.action} ${dark ? styles.dark : ""}`}>
            <Icon name="share" size={20} />
            <CountText n={count} />
          </span>
        )
      }
    >
      {(close) => (
        <>
          <p className={styles.popTitle}>{seriesId ? t(seriesKind === "podcast" ? "shareTitlePodcast" : "shareTitleSeries") : t("shareTitle")}</p>
          <button type="button" className={styles.popItem} onClick={() => (close(), void open("WHATSAPP"))}>
            <Icon name="whatsapp" size={18} /> WhatsApp
          </button>
          <button type="button" className={styles.popItem} onClick={() => (close(), void open("FACEBOOK"))}>
            <Icon name="globe" size={18} /> Facebook
          </button>
          <button type="button" className={styles.popItem} onClick={() => (close(), void copy())}>
            <Icon name="link" size={18} /> {t("copyLink")}
          </button>
          {canNative ? (
            <button type="button" className={styles.popItem} onClick={() => (close(), void native())}>
              <Icon name="share" size={18} /> {t("otherApps")}
            </button>
          ) : null}
        </>
      )}
    </Popover>
  );
}
