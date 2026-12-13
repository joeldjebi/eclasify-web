"use client";
import { play, toggle } from "@/lib/client/player";
import { usePlayer } from "@/lib/client/hooks";
import type { Teaching } from "@/lib/types";
import { Icon } from "./Icon";

/** Bouton Lecture/Pause d'une carte ou d'une page (lance le lecteur global). */
export function PlayButton({
  teaching,
  queue,
  className,
  label,
  size = 22,
}: {
  teaching: Teaching;
  queue?: Teaching[];
  className?: string;
  label?: string;
  size?: number;
}) {
  const p = usePlayer();
  const isCurrent = p.current?.id === teaching.id;
  const playing = isCurrent && p.playing;
  const onClick = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (isCurrent) toggle();
    else void play(teaching, { queue });
  };
  const text = playing ? "Pause" : isCurrent ? "Reprendre" : teaching.mediaKind === "VIDEO" ? "Regarder" : "Écouter";
  return (
    <button
      type="button"
      className={className}
      onClick={onClick}
      aria-label={label ? undefined : `${text} : ${teaching.title}`}
    >
      <Icon name={playing ? "pause" : "play"} size={size} />
      {label ? <span>{playing ? "Pause" : isCurrent ? "Reprendre" : label}</span> : null}
    </button>
  );
}
