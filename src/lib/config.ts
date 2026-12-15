/** Configuration publique (lue au build et au rendu). Aucune valeur secrète ici. */

const trimSlash = (s: string) => s.replace(/\/+$/, "");

export const API_URL = trimSlash(
  process.env.NEXT_PUBLIC_API_URL || "https://api.3virgules.online/api/v1",
);

export const SITE_URL = trimSlash(
  process.env.NEXT_PUBLIC_SITE_URL || "https://front.3virgules.online",
);

export const PRO_URL = process.env.NEXT_PUBLIC_PRO_URL || "https://pro.3virgules.online";

export const APP_STORE_URL = process.env.NEXT_PUBLIC_APP_STORE_URL || "";
export const PLAY_STORE_URL = process.env.NEXT_PUBLIC_PLAY_STORE_URL || "";

export const SITE_NAME = "Eclesify";
export const SITE_TAGLINE = "Les prédications de vos églises, partout avec vous";
export const SITE_DESCRIPTION =
  "Écoutez et regardez les prédications de vos églises d'Afrique francophone : enseignements audio et vidéo, séries, lives et pasteurs, même avec peu de data.";

/** Pays par défaut pour la connexion par téléphone. */
export const DEFAULT_COUNTRY = "CI";
