import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { OfferingResult } from "@/components/offering/OfferingResult";
import { isUuid } from "@/lib/api-server";

type Props = { params: Promise<{ id: string }>; searchParams: Promise<{ from?: string }> };

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("OfferingResult");
  return { title: t("metaTitle"), robots: { index: false } };
}

/** « ?from=app » : le prestataire ajoute ses paramètres avec un second « ? » (`from` vaut alors « app?reference=… »). */
const isFromApp = (from: string | undefined) => from?.split("?")[0] === "app";

export default async function OfferingReturnPage({ params, searchParams }: Props) {
  const { id } = await params;
  const { from } = await searchParams;
  if (!isUuid(id)) notFound();
  return (
    <div className="page">
      <OfferingResult id={id} fromApp={isFromApp(from)} />
    </div>
  );
}
