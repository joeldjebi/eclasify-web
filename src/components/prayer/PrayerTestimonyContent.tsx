"use client";
import { useTranslations } from "next-intl";
import type { TestimonyFormat, TestimonyMedia } from "@/lib/testimony";
import { TestimonyMediaView } from "../impact/TestimonyMedia";
import styles from "./Prayer.module.css";

/**
 * Contenu d'un témoignage d'exaucement : note vocale ou vidéo (lecteur), puis le texte s'il y en a.
 * Un mot d'attente tant que le serveur prépare le fichier.
 */
export function PrayerTestimonyContent({ text, format, media, who }: { text: string; format?: TestimonyFormat; media?: TestimonyMedia | null; who: string }) {
  const t = useTranslations("Prayer.mine.testimony");
  const isMedia = Boolean(format && format !== "TEXT");
  return (
    <>
      {isMedia ? (
        media?.url ? (
          <TestimonyMediaView media={media} who={who} />
        ) : (
          <p className={styles.note} data-testid="testimony-media-pending">
            {t("mediaPending")}
          </p>
        )
      ) : null}
      {text ? <p className={styles.postText}>{text}</p> : null}
    </>
  );
}
