/**
 * Chargement à la demande de hls.js (variante « light » : sans sous-titres ni DRM, inutiles ici).
 * Absent du premier chargement : le fichier n'est téléchargé qu'à la première lecture HLS
 * dans un navigateur qui n'a pas le HLS natif.
 */
import type Hls from "hls.js";

export type HlsModule = typeof Hls;

let loading: Promise<HlsModule | null> | null = null;

export function loadHls(): Promise<HlsModule | null> {
  loading ??= import("hls.js/light")
    .then((m) => (m.default as unknown as HlsModule) ?? null)
    .catch(() => {
      loading = null;
      return null;
    });
  return loading;
}
