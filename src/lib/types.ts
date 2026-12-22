/** Types des réponses de l'API Eclesify (catalogue public, fidèle connecté). */

export interface Page<T> {
  items: T[];
  total: number;
  page: number;
  limit: number;
}

export interface OrgRef {
  id: string;
  name: string;
  slug: string;
  acronym: string | null;
  logoUrl: string | null;
}

/** Serviteur de Dieu (profil solo) qui publie depuis sa chaîne ; absent ou null pour une église. */
export interface TeachingServant {
  id: string;
  slug: string;
  displayName: string;
  photoUrl: string | null;
  type: { id: string; slug: string; name: string; namePlural: string; iconKey: string };
  verified: boolean;
}

export interface BranchRef {
  id: string;
  name: string;
  city?: string | null;
  organization: OrgRef;
}

export interface PreacherRef {
  id: string;
  firstName: string | null;
  lastName: string | null;
  name: string;
  title: string | null;
  avatarUrl: string | null;
}

export interface ThemeRef {
  id?: string;
  slug: string;
  name: string;
  iconKey?: string | null;
}

export type MediaKind = "AUDIO" | "VIDEO";
export type SeriesType = "SERIES" | "PODCAST" | "DRAMA" | string;
/** Genre : message, ou film / documentaire / épisode de drama (vidéos des ministères). */
export type ContentGenre = "MESSAGE" | "FILM" | "DOCUMENTARY" | "DRAMA";
/** Âge conseillé d'un film, d'un documentaire ou d'un drama. */
export type AgeRating = "ALL" | "AGE_12" | "AGE_16";
/** Langue d'un contenu (enseignement, série). */
export type ContentLanguage = "fr" | "en";

export interface SeriesRef {
  id: string;
  title: string;
  type: SeriesType;
  language?: ContentLanguage | null;
}

export interface Teaching {
  id: string;
  title: string;
  description: string | null;
  bibleReferences: string[];
  episodeNumber: number | null;
  publishedAt: string | null;
  commentsEnabled: boolean;
  branch: BranchRef;
  preacher: PreacherRef | null;
  /** Serviteur de Dieu derrière le message (null/absent : message d'une église) */
  servant?: TeachingServant | null;
  themes: ThemeRef[];
  likeCount: number;
  likedByMe: boolean;
  commentCount: number;
  /** Liens de partage créés (équipe de l'église exclue). Facultatif pour rester robuste face à une API plus ancienne. */
  shareCount?: number;
  /** Personnes distinctes ayant téléchargé le message hors ligne (équipe exclue). Facultatif, comme shareCount. */
  downloadCount?: number;
  /**
   * Écoutes qualifiées depuis la publication (≥ 25 % ou 10 min, une par auditeur et par jour,
   * équipe de l'église exclue). Facultatif : absent tant que l'API en production ne l'envoie pas.
   */
  listenCount?: number;
  /** Personnes à qui ce message a fait du bien (« Ce message m'a aidé »). Facultatif : API plus ancienne. */
  helpedCount?: number;
  series: SeriesRef | null;
  /** Langue du message. Facultatif : absent d'une API plus ancienne (le français est alors supposé). */
  language?: ContentLanguage | null;
  mediaKind: MediaKind | null;
  durationSec: number | null;
  /**
   * Vidéo YouTube (null/absent sinon) : lue avec le lecteur YouTube intégré, sur la fiche du
   * message ; pas de lien de lecture Eclesify, de hors ligne, de doublage ni de sous-titres
   */
  youtube?: { videoId: string; url: string } | null;
  /** Genre (absent d'une API plus ancienne : message) */
  genre?: ContentGenre;
  /** Âge conseillé (films, documentaires, dramas ; null sinon) */
  ageRating?: AgeRating | null;
  /** Affiche verticale 2:3 d'un film (null : la pochette) */
  posterUrl?: string | null;
  coverUrl?: string | null;
  coverWideUrl?: string | null;
  coverSource?: string;
  /** Lien d'écoute temporaire (audio m4a), fiche détaillée seulement */
  streamUrl?: string;
  /** Lien vidéo temporaire (mp4), fiche détaillée seulement */
  videoUrl?: string;
  /** HLS adaptatif (master playlist) : audio ou vidéo selon le message ; null/absent tant que non prêt */
  hlsUrl?: string | null;
  /** Vidéo seulement : HLS audio seul (« vidéo en audio seul ») */
  audioHlsUrl?: string | null;
  /** Fichier léger hors ligne (m4a ou MP4 360p), lien signé, et son poids exact en octets */
  downloadUrl?: string | null;
  downloadSize?: number | null;
  hlsQualities?: HlsQuality[] | null;
  /** Sous-titres automatiques (fiche détaillée) ; vide ou absent si aucun */
  subtitles?: import("./subtitles").SubtitleTrack[];
  /** Pistes audio (doublage humain), version originale en premier ; absent = l'original seul */
  audioTracks?: import("./audio-tracks").AudioTrack[];
}

export interface HlsQuality {
  id: string;
  type: "audio" | "video";
  height: number | null;
  bitrate: number;
  peakBitrate: number;
  sizeBytes: number;
  codec: string;
}

export interface Progress {
  positionSec: number;
  durationSec: number | null;
  completed: boolean;
  updatedAt: string;
}

export type HistoryItem = Teaching & { progress: Progress };

export interface RankingItem extends Teaching {
  rank: number;
  metrics: {
    score: number;
    listeners: number;
    likes: number;
    openedShares: number;
    previousListeners?: number;
  };
}

export type RankingType = "trending" | "most_liked" | "most_shared" | "rising";

export interface Rankings {
  type: RankingType;
  days: number;
  formula: string;
  generatedAt: string;
  items: RankingItem[];
}

export interface ChurchRef extends OrgRef {
  verified?: boolean;
}

export interface PreacherCard extends PreacherRef {
  bio: string | null;
  churches: ChurchRef[];
  followerCount: number;
  followedByMe: boolean;
  teachingCount: number;
}

export interface SeriesCard {
  id: string;
  title: string;
  type: SeriesType;
  language?: ContentLanguage | null;
  description?: string | null;
  coverUrl?: string | null;
  coverWideUrl?: string | null;
  organization?: Omit<OrgRef, "slug"> & { slug?: string };
  branchId?: string;
}

export interface PreacherDetail extends PreacherCard {
  teachings: Teaching[];
  series: SeriesCard[];
}

export interface OrganizationCard extends OrgRef {
  description: string | null;
  country?: { iso2: string; name: string; currencyCode?: string };
  followerCount: number;
  followedByMe: boolean;
  verified?: boolean;
  /** Un live est en cours (facultatif : absent sur une API plus ancienne). */
  isLive?: boolean;
}

export interface OrganizationDetail extends OrganizationCard {
  /** Chaînes de l'église (liens publics), null si non renseignées. */
  youtubeChannelUrl?: string | null;
  facebookPageUrl?: string | null;
  tiktokUsername?: string | null;
  branches: { id: string; name: string; city: string | null; parentId: string | null }[];
  preachers: PreacherRef[];
  series: SeriesCard[];
}

export interface SeriesDetail {
  id: string;
  title: string;
  description: string | null;
  type: SeriesType;
  /** Langue de la série (facultatif, comme pour un message). */
  language?: ContentLanguage | null;
  branch: { id: string; name: string; organization: OrgRef };
  /** Serviteur de Dieu derrière la série (null/absent : série d'une église) */
  servant?: TeachingServant | null;
  coverUrl?: string | null;
  coverWideUrl?: string | null;
  /** Liens de partage créés pour la série (équipe exclue) */
  shareCount?: number;
  teachings: Teaching[];
}

export interface Theme {
  id: string;
  slug: string;
  name: string;
  iconKey: string | null;
  teachingCount: number;
}

export interface Featured {
  hero: Teaching | null;
  heroes: Teaching[];
  collections: {
    id: string;
    title: string;
    slug: string;
    description: string | null;
    items: Teaching[];
  }[];
}

export type CommentBadge = "PREACHER" | "CHURCH_STAFF" | null;

export interface Comment {
  id: string;
  teachingId: string;
  parentId: string | null;
  body: string;
  createdAt: string;
  editedAt: string | null;
  likeCount: number;
  likedByMe: boolean;
  replyCount: number;
  isPinned: boolean;
  isDeleted: boolean;
  author: { id: string; name: string; badge: CommentBadge } | null;
  isMine: boolean;
  canEdit: boolean;
  canDelete: boolean;
}

export type CommentsPage = Page<Comment> & { commentsEnabled?: boolean };

export interface PaymentMethod {
  code: string;
  name: string;
  type: "CARD" | "MOBILE_MONEY" | string;
}

export interface Country {
  iso2: string;
  name: string;
  phoneCode: string;
  phoneLength: number | null;
  currencyCode: string;
  currencySymbol: string;
  flag: string | null;
  suggestedAmounts: string[];
  minAmount: string | null;
  maxAmount: string | null;
  paymentMethods: PaymentMethod[];
}

export interface Me {
  id: string;
  phone: string | null;
  email: string | null;
  firstName: string | null;
  lastName: string | null;
  avatarUrl: string | null;
  deletionScheduledAt?: string | null;
  /** Langue choisie pour le compte (null : pas encore choisie). */
  locale?: "fr" | "en" | null;
  country?: { iso2: string; name: string; currencyCode: string } | null;
}

export interface Follows {
  preachers: (PreacherCard & { followedAt: string })[];
  organizations: (OrganizationCard & { followedAt: string })[];
}

export interface OtpRequestResult {
  phone: string;
  message: string;
  retryAfterSec?: number;
  codeLength?: number;
}
