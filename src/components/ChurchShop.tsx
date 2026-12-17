"use client";
import { useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";
import { messageOf } from "@/lib/errors";
import { fetchShopProducts } from "@/lib/client/shop";
import { PRODUCT_CATEGORIES, type ProductCategory, type ShopProductPage } from "@/lib/shop";
import { ProductCard } from "./ProductCard";
import styles from "./Shop.module.css";

const PAGE = 12;

/**
 * Boutique d'une église : grille de produits avec filtre par catégorie et recherche. La première
 * page vient du serveur (la section n'existe que si l'église a des produits) ; les filtres et « Voir plus »
 * interrogent l'API via le relais.
 */
export function ChurchShop({ slug, initial }: { slug: string; initial: ShopProductPage }) {
  const t = useTranslations("Shop");
  const [category, setCategory] = useState<ProductCategory | "">("");
  const [q, setQ] = useState("");
  const [page, setPage] = useState<ShopProductPage>(initial);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const first = useRef(true);

  // Nouveau filtre ou recherche (après un court délai) : on repart de la première page
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    const ctl = new AbortController();
    const timer = setTimeout(() => {
      setBusy(true);
      fetchShopProducts(slug, { category: category || undefined, q: q.trim() || undefined, page: 1, limit: PAGE }, ctl.signal)
        .then((r) => {
          setPage(r);
          setError(null);
        })
        .catch((e) => !ctl.signal.aborted && setError(messageOf(e)))
        .finally(() => !ctl.signal.aborted && setBusy(false));
    }, 300);
    return () => {
      clearTimeout(timer);
      ctl.abort();
    };
  }, [slug, category, q]);

  const more = async () => {
    setBusy(true);
    try {
      const r = await fetchShopProducts(slug, { category: category || undefined, q: q.trim() || undefined, page: page.page + 1, limit: PAGE });
      setPage({ ...r, items: [...page.items, ...r.items] });
      setError(null);
    } catch (e) {
      setError(messageOf(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div>
      <div className={styles.filters}>
        <div className={styles.cats} role="group" aria-label={t("categories")}>
          <button type="button" className="chip" aria-pressed={category === ""} onClick={() => setCategory("")}>
            {t("all")}
          </button>
          {PRODUCT_CATEGORIES.map((c) => (
            <button key={c} type="button" className="chip" aria-pressed={category === c} onClick={() => setCategory(c)}>
              {t(`category.${c}`)}
            </button>
          ))}
        </div>
        <label className={styles.search}>
          <span className="sr-only">{t("search")}</span>
          <input className="input" type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={t("search")} maxLength={100} />
        </label>
      </div>
      {error ? (
        <p className="notice" role="alert">
          {error}
        </p>
      ) : null}
      <div aria-busy={busy} aria-live="polite">
        {page.items.length === 0 && !busy ? (
          <p className="muted">{t("noResults")}</p>
        ) : (
          <div className={styles.grid}>
            {page.items.map((p) => (
              <ProductCard key={p.id} product={p} />
            ))}
          </div>
        )}
      </div>
      {page.items.length < page.total ? (
        <div className={styles.more}>
          <button type="button" className="btn btn-soft" disabled={busy} onClick={() => void more()}>
            {t("more")}
          </button>
        </div>
      ) : null}
    </div>
  );
}
