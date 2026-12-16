import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { SeedResult } from "@/components/SeedResult";
import { isUuid } from "@/lib/api-server";

type Props = { params: Promise<{ id: string }>; searchParams: Promise<{ from?: string }> };

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("Seed");
  return { title: t("metaTitle"), robots: { index: false } };
}

/**
 * « ?from=app » : FineoPay ajoute ses paramètres (`reference`, `syncRef`, `status`) à l'adresse de
 * retour ; s'il les colle avec un second « ? », `from` vaut « app?reference=… ».
 */
function isFromApp(from: string | undefined): boolean {
  return from?.split("?")[0] === "app";
}

/** Retour de la page de paiement FineoPay : interroge le statut de la semence (site) ou renvoie vers l'app. */
export default async function SeedReturnPage({ params, searchParams }: Props) {
  const { id } = await params;
  const { from } = await searchParams;
  if (!isUuid(id)) notFound();
  return (
    <div className="page">
      <SeedResult id={id} fromApp={isFromApp(from)} />
    </div>
  );
}
