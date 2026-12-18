import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { OfferingFlow } from "@/components/offering/OfferingFlow";
import { isUuid } from "@/lib/api-server";

type Props = { params: Promise<{ requestId: string; intercessorId: string }> };

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("OfferingFlow");
  return { title: t("metaTitle"), robots: { index: false } };
}

export default async function OffrandePage({ params }: Props) {
  const { requestId, intercessorId } = await params;
  if (!isUuid(requestId) || !isUuid(intercessorId)) notFound();
  return (
    <div className="page">
      <OfferingFlow requestId={requestId} intercessorId={intercessorId} />
    </div>
  );
}
