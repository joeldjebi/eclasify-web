/** Configuration publique (lue au build et au rendu). Aucune valeur secrète ici. */

const trimSlash = (s: string) => s.replace(/\/+$/, "");

export const API_URL = trimSlash(
  process.env.NEXT_PUBLIC_API_URL || "https://api.eclesify.com/api/v1",
);

export const SITE_URL = trimSlash(
  process.env.NEXT_PUBLIC_SITE_URL || "https://eclesify.com",
);

export const PRO_URL = process.env.NEXT_PUBLIC_PRO_URL || "https://pro.eclesify.com";

export const APP_STORE_URL = process.env.NEXT_PUBLIC_APP_STORE_URL || "";
export const PLAY_STORE_URL = process.env.NEXT_PUBLIC_PLAY_STORE_URL || "";

export const SITE_NAME = "Eclesify";
// Accroche et description : voir `Metadata.tagline` / `Metadata.description` dans messages/*.json.

/** Pays par défaut pour la connexion par téléphone. */
export const DEFAULT_COUNTRY = "CI";
