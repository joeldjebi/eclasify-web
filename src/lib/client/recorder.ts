/**
 * Enregistrement d'une note vocale ou d'une vidéo dans le navigateur (MediaRecorder).
 * La durée maximale est imposée ici (arrêt automatique) ; le serveur la revérifie.
 */
import { MAX_RECORD_SEC, type MediaFormat } from "../testimony";

export type RecorderError = "unsupported" | "denied" | "failed";

export class RecordingError extends Error {
  constructor(readonly code: RecorderError) {
    super(code);
  }
}

export interface Recording {
  blob: Blob;
  mime: string;
  durationSec: number;
}

export interface RecorderHandle {
  /** Flux caméra / micro (aperçu en direct de la vidéo) */
  stream: MediaStream;
  /** Arrête et renvoie l'enregistrement */
  stop: () => Promise<Recording>;
  /** Abandonne sans rien produire */
  cancel: () => void;
}

const MIME_CANDIDATES: Record<MediaFormat, string[]> = {
  VOICE: ["audio/webm;codecs=opus", "audio/webm", "audio/mp4", "audio/ogg;codecs=opus"],
  VIDEO: ["video/webm;codecs=vp8,opus", "video/webm", "video/mp4"],
};

/** Premier type d'enregistrement pris en charge par ce navigateur. */
export function pickMimeType(format: MediaFormat): string | undefined {
  if (typeof MediaRecorder === "undefined" || typeof MediaRecorder.isTypeSupported !== "function") return undefined;
  return MIME_CANDIDATES[format].find((m) => MediaRecorder.isTypeSupported(m));
}

export function canRecord(): boolean {
  return typeof window !== "undefined" && typeof MediaRecorder !== "undefined" && !!navigator.mediaDevices?.getUserMedia;
}

/**
 * Démarre l'enregistrement. `onTick` reçoit les secondes écoulées chaque seconde ; à la durée
 * maximale, l'enregistrement s'arrête seul (`onLimit`).
 */
export async function startRecording(
  format: MediaFormat,
  hooks: { onTick?: (sec: number) => void; onLimit?: () => void } = {},
): Promise<RecorderHandle> {
  if (!canRecord()) throw new RecordingError("unsupported");
  let stream: MediaStream;
  try {
    stream = await navigator.mediaDevices.getUserMedia(
      format === "VIDEO" ? { audio: true, video: { facingMode: "user", width: { ideal: 720 }, height: { ideal: 1280 }, aspectRatio: { ideal: 9 / 16 } } } : { audio: true },
    );
  } catch {
    throw new RecordingError("denied");
  }
  const mimeType = pickMimeType(format);
  let recorder: MediaRecorder;
  try {
    recorder = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream);
  } catch {
    stream.getTracks().forEach((t) => t.stop());
    throw new RecordingError("failed");
  }

  const chunks: Blob[] = [];
  const startedAt = Date.now();
  let cancelled = false;
  let timer: ReturnType<typeof setInterval> | null = null;
  let finish: (r: Recording) => void = () => undefined;
  let fail: (e: Error) => void = () => undefined;
  // Le résultat existe dès l'arrêt, que ce soit le fidèle ou la limite de durée qui l'ait provoqué
  const done = new Promise<Recording>((resolve, reject) => {
    finish = resolve;
    fail = reject;
  });
  done.catch(() => undefined);

  const release = () => {
    if (timer) clearInterval(timer);
    timer = null;
    stream.getTracks().forEach((t) => t.stop());
  };
  recorder.ondataavailable = (e) => {
    if (e.data && e.data.size > 0) chunks.push(e.data);
  };
  recorder.onerror = () => {
    release();
    fail(new RecordingError("failed"));
  };
  recorder.onstop = () => {
    release();
    if (cancelled) return;
    const mime = recorder.mimeType || mimeType || (format === "VIDEO" ? "video/webm" : "audio/webm");
    const durationSec = Math.min(MAX_RECORD_SEC[format], (Date.now() - startedAt) / 1000);
    finish({ blob: new Blob(chunks, { type: mime }), mime, durationSec });
  };

  recorder.start(1000);
  timer = setInterval(() => {
    const sec = (Date.now() - startedAt) / 1000;
    hooks.onTick?.(Math.min(sec, MAX_RECORD_SEC[format]));
    if (sec >= MAX_RECORD_SEC[format] && recorder.state === "recording") {
      hooks.onLimit?.();
      recorder.stop();
    }
  }, 250);

  return {
    stream,
    stop: () => {
      if (recorder.state === "recording") recorder.stop();
      return done;
    },
    cancel: () => {
      cancelled = true;
      if (recorder.state !== "inactive") recorder.stop();
      else release();
    },
  };
}
