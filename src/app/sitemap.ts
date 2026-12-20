import type { MetadataRoute } from "next";
import { getIntercessors, getOrganizations, getPreachers, getServants, getTeachings } from "@/lib/api-server";
import { SITE_URL } from "@/lib/config";

export const revalidate = 3600;

/**
 * Plan du site : pages publiques + enseignements, pasteurs et églises (catalogue public).
 * Langue forcée (`lang`) : le plan reste statique, sans lire le cookie de la requête.
 */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const now = new Date();
  const fixed: MetadataRoute.Sitemap = [
    { url: `${SITE_URL}/`, lastModified: now, changeFrequency: "daily", priority: 1 },
    { url: `${SITE_URL}/accueil`, lastModified: now, changeFrequency: "hourly", priority: 0.9 },
    { url: `${SITE_URL}/explorer`, changeFrequency: "daily", priority: 0.7 },
    { url: `${SITE_URL}/tendances`, changeFrequency: "daily", priority: 0.7 },
    { url: `${SITE_URL}/mur-de-priere`, changeFrequency: "daily", priority: 0.5 },
    { url: `${SITE_URL}/courts`, changeFrequency: "daily", priority: 0.6 },
    { url: `${SITE_URL}/intercesseurs`, changeFrequency: "weekly", priority: 0.4 },
    { url: `${SITE_URL}/serviteurs`, changeFrequency: "weekly", priority: 0.5 },
    { url: `${SITE_URL}/pasteurs`, changeFrequency: "weekly", priority: 0.6 },
    { url: `${SITE_URL}/cgu`, changeFrequency: "yearly", priority: 0.1 },
    { url: `${SITE_URL}/confidentialite`, changeFrequency: "yearly", priority: 0.1 },
    { url: `${SITE_URL}/suppression-compte`, changeFrequency: "yearly", priority: 0.1 },
  ];
  const [teachings, preachers, orgs, intercessors, servants] = await Promise.all([
    getTeachings({ limit: 100, lang: "fr" }),
    getPreachers({ limit: 100, lang: "fr" }),
    getOrganizations({ limit: 100, lang: "fr" }),
    getIntercessors({ limit: 100, sort: "answered", lang: "fr" }),
    getServants({ limit: 100, lang: "fr" }),
  ]);
  return [
    ...fixed,
    ...(teachings?.items ?? []).map((t) => ({
      url: `${SITE_URL}/t/${t.id}`,
      lastModified: t.publishedAt ? new Date(t.publishedAt) : undefined,
      changeFrequency: "weekly" as const,
      priority: 0.8,
    })),
    ...(preachers?.items ?? []).map((p) => ({ url: `${SITE_URL}/p/${p.id}`, changeFrequency: "weekly" as const, priority: 0.6 })),
    ...(intercessors?.items ?? []).map((i) => ({ url: `${SITE_URL}/intercesseurs/${i.id}`, changeFrequency: "weekly" as const, priority: 0.4 })),
    ...(servants?.items ?? []).map((v) => ({ url: `${SITE_URL}/serviteurs/${v.slug}`, changeFrequency: "weekly" as const, priority: 0.5 })),
    ...(orgs?.items ?? []).map((o) => ({ url: `${SITE_URL}/e/${o.slug}`, changeFrequency: "weekly" as const, priority: 0.6 })),
  ];
}
