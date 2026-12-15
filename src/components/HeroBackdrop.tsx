/* eslint-disable @next/next/no-img-element -- image déjà redimensionnée par l'API (voir Cover.tsx) */
import { coverGradient } from "./Cover";
import styles from "./Page.module.css";

/**
 * Fond d'en-tête « hero » dérivé de la pochette ou de l'avatar : image très floutée qui se fond
 * dans le fond de page (comme les pages d'artiste ou d'émission des apps Apple). Purement décoratif.
 */
export function HeroBackdrop({ src, seed }: { src?: string | null; seed: string }) {
  return (
    <div className={styles.heroBg} aria-hidden="true" style={src ? undefined : { background: coverGradient(seed) }}>
      {src ? <img src={src} alt="" loading="eager" decoding="async" /> : null}
    </div>
  );
}
