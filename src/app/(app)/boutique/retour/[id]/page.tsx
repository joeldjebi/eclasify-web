import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { ShopResult } from "@/components/ShopResult";
import { isUuid } from "@/lib/api-server";
import { isFromApp } from "@/lib/shop";

type Props = { params: Promise<{ id: string }>; searchParams: Promise<{ from?: string }> };

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("ShopResult");
  return { title: t("metaTitle"), robots: { index: false } };
}

/**
 * Retour de la page de paiement FineoPay (l'identifiant est celui du paiement) : interroge le statut de la
 * commande (site), ou renvoie vers l'app quand l'achat vient de l'app (`?from=app`).
 */
export default async function ShopReturnPage({ params, searchParams }: Props) {
  const { id } = await params;
  const { from } = await searchParams;
  if (!isUuid(id)) notFound();
  return (
    <div className="page">
      <ShopResult id={id} fromApp={isFromApp(from)} />
    </div>
  );
}
