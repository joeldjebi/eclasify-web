"use client";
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
  const [busy, setBusy] = useState(false);
  const click = async () => {
    if (!requireAuth("Connectez-vous pour aimer ce message et le retrouver dans vos favoris.")) return;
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
      if (r.likedByMe) toast("Ajouté à vos favoris");
    } catch (e) {
      onChange?.(liked, count);
      toast(messageOf(e));
    } finally {
      setBusy(false);
    }
  };
  const label = actionLabel("J’aime", count, "J’aime", "J’aime");
  return (
    <button
      type="button"
      className={`${styles.action} ${dark ? styles.dark : ""}`}
      aria-pressed={liked}
      aria-label={label}
      title={liked ? "Je n’aime plus" : "J’aime"}
      onClick={click}
    >
      <Icon name="heart" filled={liked} size={20} className={liked ? styles.liked : undefined} />
      <CountText n={count} />
    </button>
  );
}

/** Compteur visible d'une pastille (masqué à 0 : l'icône seule suffit). */
export function CountText({ n }: { n: number | null | undefined }) {
  return n && n > 0 ? <span aria-hidden="true">{formatCount(n)}</span> : null;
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
  const [state, setState] = useState(followed);
  const [seen, setSeen] = useState(followed);
  if (followed !== seen) {
    setSeen(followed);
    setState(followed);
  }
  const click = async () => {
    if (!requireAuth("Connectez-vous pour suivre et ne manquer aucun nouveau message.")) return;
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
          <Icon name="check" size={16} /> Abonné
        </>
      ) : (
        "Suivre"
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
  title,
  count = 0,
  onShared,
  dark = false,
}: {
  teachingId: string;
  title: string;
  count?: number;
  onShared?: () => void;
  dark?: boolean;
}) {
  const fallback = `${SITE_URL}/t/${teachingId}`;
  const link = async (channel: "WHATSAPP" | "FACEBOOK" | "COPY" | "OTHER") => {
    try {
      const r = await api<{ url: string }>(`catalog/teachings/${teachingId}/shares`, {
        method: "POST",
        body: { channel, deviceId: getDeviceId() },
      });
      onShared?.();
      return r.url || fallback;
    } catch {
      return fallback;
    }
  };
  const text = `Écoutez « ${title} » sur Eclesify`;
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
      toast("Lien copié. Collez-le où vous voulez !");
    } catch {
      window.prompt("Copiez ce lien :", url);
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
      label={actionLabel("Partager", count, "partage", "partages")}
      title="Partager"
      up={false}
      align="left"
      button={
        <span className={`${styles.action} ${dark ? styles.dark : ""}`}>
          <Icon name="share" size={20} />
          <CountText n={count} />
        </span>
      }
    >
      {(close) => (
        <>
          <p className={styles.popTitle}>Partager ce message</p>
          <button type="button" className={styles.popItem} onClick={() => (close(), void open("WHATSAPP"))}>
            <Icon name="whatsapp" size={18} /> WhatsApp
          </button>
          <button type="button" className={styles.popItem} onClick={() => (close(), void open("FACEBOOK"))}>
            <Icon name="globe" size={18} /> Facebook
          </button>
          <button type="button" className={styles.popItem} onClick={() => (close(), void copy())}>
            <Icon name="link" size={18} /> Copier le lien
          </button>
          {canNative ? (
            <button type="button" className={styles.popItem} onClick={() => (close(), void native())}>
              <Icon name="share" size={18} /> Autres applications
            </button>
          ) : null}
        </>
      )}
    </Popover>
  );
}
