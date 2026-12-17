"use client";
import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { getVideoElement } from "@/lib/client/player";
import { usePlayer } from "@/lib/client/hooks";
import { isPipActive, isPipSupported, subscribePip, togglePip } from "@/lib/client/pip";
import { Icon } from "../Icon";

/**
 * Bouton « Image dans l'image » : détache la vidéo du lecteur dans une petite fenêtre flottante.
 * Invisible pour l'audio, pour le mode « audio seul » et si le navigateur ne sait pas le faire.
 */
export function PipButton({ className, size = 18 }: { className?: string; size?: number }) {
  const p = usePlayer();
  const tr = useTranslations("Player");
  const isVideo = p.current?.mediaKind === "VIDEO" && p.mode === "video";
  const [supported, setSupported] = useState(false);
  const [active, setActive] = useState(false);

  useEffect(() => {
    const video = isVideo ? getVideoElement() : null;
    if (!video) return;
    const sync = () => {
      setSupported(isPipSupported(video));
      setActive(isPipActive(video));
    };
    sync();
    return subscribePip(video, sync);
  }, [isVideo, p.current?.id]);

  if (!isVideo || !supported) return null;
  const label = active ? tr("pipExit") : tr("pip");
  return (
    <button type="button" className={className} onClick={() => void togglePip(getVideoElement())} aria-pressed={active} aria-label={label} title={label}>
      <Icon name="pip" size={size} />
    </button>
  );
}
