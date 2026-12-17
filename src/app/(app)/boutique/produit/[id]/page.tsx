import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { ProductView } from "@/components/ProductView";
import { getShopProduct, isUuid } from "@/lib/api-server";
import { SITE_URL } from "@/lib/config";
import { formatAmount, truncate } from "@/lib/format";
import { productHref } from "@/lib/shop";

type Props = { params: Promise<{ id: string }> };
export const revalidate = 60;

async function load(id: string) {
  return isUuid(id) ? getShopProduct(id) : null;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  const p = await load(id);
  const t = await getTranslations("Shop");
  if (!p) return { title: t("notFound"), robots: { index: false } };
  const price = p.priceMin !== null ? formatAmount(p.priceMin, p.currencySymbol) : "";
  const description = truncate(p.description || t("metaDescription", { title: p.title, org: p.organization.name }), 180);
  const images = p.image ? [{ url: p.image }] : undefined;
  return {
    title: `${p.title} · ${p.organization.name}`,
    description,
    alternates: { canonical: productHref(p.id) },
    openGraph: { type: "website", title: price ? `${p.title} — ${price}` : p.title, description, url: `${SITE_URL}${productHref(p.id)}`, images },
    twitter: { card: images ? "summary_large_image" : "summary", title: p.title, description },
  };
}

export default async function ProductPage({ params }: Props) {
  const { id } = await params;
  const p = await load(id);
  if (!p) notFound();
  return (
    <div className="page">
      <ProductView product={p} />
    </div>
  );
}
