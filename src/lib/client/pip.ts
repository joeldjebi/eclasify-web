/**
 * Image dans l'image (Picture-in-Picture) du lecteur vidéo.
 * - Chrome, Edge, Firefox récent, Safari ≥ 13.1 : API standard (`requestPictureInPicture`).
 * - Safari iOS (et anciens Safari) : modes de présentation WebKit.
 * Aucune dépendance au lecteur : tout part de l'élément <video>.
 */

type WebkitVideo = HTMLVideoElement & {
  webkitSupportsPresentationMode?: (mode: string) => boolean;
  webkitSetPresentationMode?: (mode: string) => void;
  webkitPresentationMode?: string;
};
type PipDocument = Document & { pictureInPictureEnabled?: boolean; pictureInPictureElement?: Element | null; exitPictureInPicture?: () => Promise<void> };

const WK_PIP = "picture-in-picture";

function wk(video: HTMLVideoElement): WebkitVideo {
  return video as WebkitVideo;
}

/** Le navigateur sait-il détacher cette vidéo ? (le bouton n'est montré que dans ce cas) */
export function isPipSupported(video: HTMLVideoElement | null): boolean {
  if (!video || typeof document === "undefined") return false;
  if ((document as PipDocument).pictureInPictureEnabled === true && typeof video.requestPictureInPicture === "function") return true;
  try {
    return typeof wk(video).webkitSetPresentationMode === "function" && wk(video).webkitSupportsPresentationMode?.(WK_PIP) === true;
  } catch {
    return false;
  }
}

/** La vidéo est-elle actuellement dans la fenêtre flottante ? */
export function isPipActive(video: HTMLVideoElement | null): boolean {
  if (!video || typeof document === "undefined") return false;
  return (document as PipDocument).pictureInPictureElement === video || wk(video).webkitPresentationMode === WK_PIP;
}

/** Détache la vidéo ; si elle l'est déjà, la remet dans la page. Ne lève jamais d'erreur. */
export async function togglePip(video: HTMLVideoElement | null): Promise<void> {
  if (!video || !isPipSupported(video)) return;
  const doc = document as PipDocument;
  try {
    if (doc.pictureInPictureElement === video) {
      await doc.exitPictureInPicture?.();
    } else if (wk(video).webkitPresentationMode === WK_PIP) {
      wk(video).webkitSetPresentationMode?.("inline");
    } else if (doc.pictureInPictureEnabled === true && typeof video.requestPictureInPicture === "function") {
      await video.requestPictureInPicture();
    } else {
      wk(video).webkitSetPresentationMode?.(WK_PIP);
    }
  } catch {
    // Refus (pas de geste, métadonnées pas encore chargées, politique du navigateur) : sans conséquence
  }
}

/** Écoute les changements d'état (entrée/sortie). Retourne la fonction de désabonnement. */
export function subscribePip(video: HTMLVideoElement, cb: () => void): () => void {
  const events = ["enterpictureinpicture", "leavepictureinpicture", "webkitpresentationmodechanged", "loadedmetadata"];
  for (const e of events) video.addEventListener(e, cb);
  return () => {
    for (const e of events) video.removeEventListener(e, cb);
  };
}
