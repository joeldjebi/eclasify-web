/**
 * « Ils sont déjà sur Eclesify » : regroupe les données publiques du catalogue (églises vérifiées,
 * pasteurs, pays) pour la page d'accueil du site. Fonctions pures, sans appel réseau.
 */
import type { Country, OrganizationCard, PreacherCard } from "@/lib/types";

export interface CommunityCountry {
  iso2: string;
  name: string;
  flag: string;
  churches: number;
}

export interface CommunityChurch {
  org: OrganizationCard;
  city: string | null;
  country: CommunityCountry | null;
}

export interface Community {
  churchCount: number;
  preacherCount: number;
  countries: CommunityCountry[];
  churches: CommunityChurch[];
  preachers: PreacherCard[];
  /** Chiffres assez parlants pour un compteur (sinon on montre seulement logos et pays). */
  showStats: boolean;
}

/** Drapeau emoji à partir du code ISO (lettres régionales Unicode), sans ressource externe. */
export function flagEmoji(iso2: string): string {
  const code = iso2.trim().toUpperCase();
  if (!/^[A-Z]{2}$/.test(code)) return "";
  return String.fromCodePoint(...[...code].map((c) => 0x1f1e6 + c.charCodeAt(0) - 65));
}

/** Seuils sous lesquels un compteur paraîtrait anecdotique. */
export const MIN_STATS = { countries: 3, churches: 6 } as const;

export function buildCommunity(input: {
  orgs: OrganizationCard[];
  orgTotal?: number;
  preachers: PreacherCard[];
  preacherTotal?: number;
  countries?: Country[] | null;
  /** Ville principale de chaque église (par id), si connue. */
  cities?: Record<string, string | null | undefined>;
  maxChurches?: number;
  maxPreachers?: number;
  /** Langue de l'interface, pour trier les noms (français par défaut). */
  locale?: string;
}): Community {
  const { orgs, preachers, cities = {}, maxChurches = 12, maxPreachers = 12, locale = "fr" } = input;
  const verified = orgs.filter((o) => o.verified !== false);
  const ref = new Map((input.countries ?? []).map((c) => [c.iso2.toUpperCase(), c]));

  const byIso = new Map<string, CommunityCountry>();
  for (const o of verified) {
    if (!o.country?.iso2) continue;
    const iso = o.country.iso2.toUpperCase();
    const current = byIso.get(iso);
    if (current) current.churches += 1;
    else {
      const c = ref.get(iso);
      byIso.set(iso, { iso2: iso, name: c?.name ?? o.country.name, flag: c?.flag || flagEmoji(iso), churches: 1 });
    }
  }
  const countries = [...byIso.values()].sort((a, b) => b.churches - a.churches || a.name.localeCompare(b.name, locale));

  const churches = [...verified]
    .sort((a, b) => (b.followerCount ?? 0) - (a.followerCount ?? 0) || a.name.localeCompare(b.name, locale))
    .slice(0, maxChurches)
    .map((org) => ({
      org,
      city: cities[org.id]?.trim() || null,
      country: org.country?.iso2 ? byIso.get(org.country.iso2.toUpperCase()) ?? null : null,
    }));

  // Pasteurs rattachés à au moins une église vérifiée
  const publicPreachers = preachers.filter((p) => p.churches.some((c) => c.verified !== false));
  const shownPreachers = [...publicPreachers]
    .sort((a, b) => (b.followerCount ?? 0) - (a.followerCount ?? 0) || (b.teachingCount ?? 0) - (a.teachingCount ?? 0))
    .slice(0, maxPreachers);

  // Totaux : celui de l'API quand toute la liste n'a pas été lue, sinon le décompte filtré
  const churchCount = input.orgTotal && input.orgTotal > orgs.length ? input.orgTotal : verified.length;
  const preacherCount =
    input.preacherTotal && input.preacherTotal > preachers.length ? input.preacherTotal : publicPreachers.length;

  return {
    churchCount,
    preacherCount,
    countries,
    churches,
    preachers: shownPreachers,
    showStats: countries.length >= MIN_STATS.countries && churchCount >= MIN_STATS.churches,
  };
}

/** Ville du siège (branche sans parent), sinon la première branche renseignée. */
export function mainCity(branches: { city: string | null; parentId: string | null }[] | undefined): string | null {
  if (!branches?.length) return null;
  const root = branches.find((b) => !b.parentId && b.city?.trim());
  return (root ?? branches.find((b) => b.city?.trim()))?.city?.trim() ?? null;
}
