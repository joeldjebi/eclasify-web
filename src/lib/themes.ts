import type { IconName } from "@/components/Icon";

/** Icône de chaque thème (clé iconKey fournie par l'API). */
export const THEME_ICONS: Record<string, IconName> = {
  faith: "sparkles",
  prayer: "mic",
  family: "home",
  healing: "heart",
  finance: "trendUp",
  youth: "flame",
  worship: "headphones",
  evangelism: "globe",
  "holy-spirit": "flame",
  hope: "sun",
  wisdom: "library",
  "christian-life": "compass",
};

/** Formats d'Explorer. Libellé et description : `Formats.<slug>.label` / `.text` dans messages/*.json. */
export const FORMATS: { slug: "audio" | "video" | "courts" | "series"; icon: IconName }[] = [
  { slug: "audio", icon: "headphones" },
  { slug: "video", icon: "video" },
  { slug: "courts", icon: "clock" },
  { slug: "series", icon: "layers" },
];
