"use client";
import { useLayoutEffect, useRef } from "react";
import { registerVideoHost } from "@/lib/client/player";

/** Emplacement où le lecteur global vient afficher sa vidéo (l'élément est déplacé, pas recréé). */
export function VideoHost({ priority, className }: { priority: number; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  // Effet « layout » : la vidéo est replacée dans le même cycle que le retrait de l'ancien hôte
  useLayoutEffect(() => {
    if (!ref.current) return;
    return registerVideoHost(ref.current, priority);
  }, [priority]);
  return <div ref={ref} className={className} />;
}
