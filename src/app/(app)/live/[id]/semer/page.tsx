import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { SeedFlow } from "@/components/SeedFlow";
import { getCountries, getLive } from "@/lib/api-server";
import { DEFAULT_COUNTRY } from "@/lib/config";
import { isLiveId } from "@/lib/lives";
import { liveSeedTarget } from "@/lib/seed";

type Props = { params: Promise<{ id: string }> };

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Seed");
  return { title: t("metaTitle"), robots: { index: false } };
}

/** Semer pendant un live : même parcours que pour un message, au bénéfice de l'église du live. */
export default async function SemerLivePage({ params }: Props) {
  const { id } = await params;
  if (!isLiveId(id)) notFound();
  const [l, countries] = await Promise.all([getLive(id), getCountries()]);
  if (!l) notFound();
  const country = countries?.find((c) => c.iso2 === DEFAULT_COUNTRY) ?? countries?.[0] ?? null;
  return (
    <div className="page">
      <SeedFlow target={liveSeedTarget(l)} country={country} />
    </div>
  );
}
