"use client";
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { priceLabel, productHref, type ShopProductCard } from "@/lib/shop";
import { Cover } from "./Cover";
import styles from "./Shop.module.css";

/** Carte de produit : photo, titre, prix (« à partir de » s'il y a plusieurs prix), « Épuisé ». */
export function ProductCard({ product: p }: { product: ShopProductCard }) {
  const t = useTranslations("Shop");
  const locale = useLocale();
  const price = priceLabel(p, (price) => t("from", { price }), locale);
  return (
    <article className={styles.card}>
      <Link href={productHref(p.id)} className={styles.cardLink} prefetch={false}>
        <div className={styles.media}>
          <Cover src={p.image} title={p.title} />
          {!p.available ? <span className={styles.soldOut}>{t("soldOut")}</span> : null}
        </div>
        <h3 className={styles.cardTitle}>{p.title}</h3>
        {price ? <p className={styles.price}>{price}</p> : null}
      </Link>
    </article>
  );
}
