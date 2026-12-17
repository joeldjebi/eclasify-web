"use client";
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { priceLabel, productHref, type ShopProductCard } from "@/lib/shop";
import styles from "./Shop.module.css";

/**
 * Carte discrète sous un message : « 📖 Le livre de ce message — 5 000 FCFA » (un seul produit lié),
 * sinon « 📖 Voir la boutique » vers la boutique de l'église.
 */
export function TeachingBookCard({ products }: { products: ShopProductCard[] }) {
  const t = useTranslations("Shop");
  const locale = useLocale();
  if (products.length === 0) return null;
  const one = products.length === 1 ? products[0] : null;
  const price = one ? priceLabel(one, (price) => t("from", { price }), locale) : null;
  return (
    <Link href={one ? productHref(one.id) : `/e/${products[0].organization.slug}#boutique`} className={styles.book}>
      <span aria-hidden="true">📖</span>
      <span>{one ? (price ? t("bookOfMessage", { price: one.available ? price : t("soldOut") }) : t("bookOfMessageNoPrice")) : t("seeShop")}</span>
    </Link>
  );
}
