import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { PrayerForm } from "@/components/prayer/PrayerForm";
import { getOrganization } from "@/lib/api-server";

type Props = { searchParams: Promise<{ eglise?: string }> };

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Prayer.form");
  return { title: t("metaTitle"), alternates: { canonical: "/priere" } };
}

/** « Demander la prière » ; `?eglise=<slug>` préselectionne l'église (lien depuis sa page). */
export default async function PrierePage({ searchParams }: Props) {
  const { eglise } = await searchParams;
  const org = eglise && /^[a-z0-9-]{1,120}$/i.test(eglise) ? await getOrganization(eglise) : null;
  return (
    <div className="page">
      <PrayerForm preselected={org ? { id: org.id, name: org.name } : null} />
    </div>
  );
}
