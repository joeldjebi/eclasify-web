import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { SeedFlow } from "@/components/SeedFlow";
import { getCountries, getTeaching, isUuid } from "@/lib/api-server";
import { DEFAULT_COUNTRY } from "@/lib/config";
import { teachingSeedTarget } from "@/lib/seed";

type Props = { params: Promise<{ id: string }> };

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Seed");
  return { title: t("metaTitle"), robots: { index: false } };
}

export default async function SemerPage({ params }: Props) {
  const { id } = await params;
  if (!isUuid(id)) notFound();
  const [t, countries] = await Promise.all([getTeaching(id), getCountries()]);
  if (!t) notFound();
  const country = countries?.find((c) => c.iso2 === DEFAULT_COUNTRY) ?? countries?.[0] ?? null;
  return (
    <div className="page">
      <SeedFlow target={teachingSeedTarget(t)} country={country} />
    </div>
  );
}
