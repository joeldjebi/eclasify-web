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

export const FORMATS: { slug: string; label: string; icon: IconName; text: string }[] = [
  { slug: "audio", label: "Audio", icon: "headphones", text: "Léger, idéal en déplacement" },
  { slug: "video", label: "Vidéo", icon: "video", text: "Cultes et enseignements filmés" },
  { slug: "courts", label: "Courts messages", icon: "clock", text: "Moins de 10 minutes" },
  { slug: "series", label: "Séries & podcasts", icon: "layers", text: "Des enseignements suivis" },
];
