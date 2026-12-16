import type { Metadata } from "next";
import styles from "@/components/site/Site.module.css";

const VIDEO = "/video/eclesify-lecture-arriere-plan.mp4";

export const metadata: Metadata = {
  title: "Lecture audio en arrière-plan",
  description: "Démonstration de la lecture des prédications en arrière-plan dans l'app Eclesify (Android).",
  alternates: { canonical: "/video-declaration" },
  robots: { index: false, follow: false },
};

/**
 * Vidéo de démonstration pour la déclaration Google Play « Foreground service permissions »
 * (FOREGROUND_SERVICE_MEDIA_PLAYBACK) : lecture dans l'app, poursuite hors de l'app, contrôles
 * dans la notification. Page non indexée, lien donné à Google.
 */
export default function VideoDeclaration() {
  return (
    <article className={styles.legal}>
      <h1>Lecture audio en arrière-plan</h1>
      <p className="muted">
        Eclesify (Android) : une prédication lancée dans l&apos;app continue quand l&apos;utilisateur quitte
        l&apos;app ; le lecteur reste disponible dans la notification (pause, reprise). C&apos;est le seul usage
        du service au premier plan de type « media playback ».
      </p>
      <video
        src={VIDEO}
        controls
        playsInline
        preload="metadata"
        style={{ width: "100%", maxWidth: 360, borderRadius: 16, display: "block", margin: "24px auto" }}
      />
      <p className="muted">
        <a href={VIDEO} download>
          Télécharger la vidéo (MP4, 31 s)
        </a>
      </p>
    </article>
  );
}
