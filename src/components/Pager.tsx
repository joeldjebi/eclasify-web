import Link from "next/link";
import { useTranslations } from "next-intl";
import { Icon } from "./Icon";

/** Pagination simple par lien (`?page=N`) : Précédent · Page X sur Y · Suivant. */
export function Pager({ basePath, page, pages }: { basePath: string; page: number; pages: number }) {
  const t = useTranslations("Pager");
  if (pages <= 1) return null;
  const href = (n: number) => (n <= 1 ? basePath : `${basePath}${basePath.includes("?") ? "&" : "?"}page=${n}`);
  return (
    <nav aria-label={t("label")} style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 12, marginTop: 32 }}>
      {page > 1 ? (
        <Link href={href(page - 1)} className="btn btn-soft btn-sm" rel="prev">
          <Icon name="chevronLeft" size={18} /> {t("previous")}
        </Link>
      ) : null}
      <span className="muted" aria-current="page">
        {t("status", { page, pages })}
      </span>
      {page < pages ? (
        <Link href={href(page + 1)} className="btn btn-soft btn-sm" rel="next">
          {t("next")} <Icon name="chevronRight" size={18} />
        </Link>
      ) : null}
    </nav>
  );
}
