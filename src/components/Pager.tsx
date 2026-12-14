import Link from "next/link";
import { Icon } from "./Icon";

/** Pagination simple par lien (`?page=N`) : Précédent · Page X sur Y · Suivant. */
export function Pager({ basePath, page, pages }: { basePath: string; page: number; pages: number }) {
  if (pages <= 1) return null;
  const href = (n: number) => (n <= 1 ? basePath : `${basePath}?page=${n}`);
  return (
    <nav aria-label="Pages" style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 12, marginTop: 32 }}>
      {page > 1 ? (
        <Link href={href(page - 1)} className="btn btn-soft btn-sm" rel="prev">
          <Icon name="chevronLeft" size={18} /> Précédent
        </Link>
      ) : null}
      <span className="muted" aria-current="page">
        Page {page} sur {pages}
      </span>
      {page < pages ? (
        <Link href={href(page + 1)} className="btn btn-soft btn-sm" rel="next">
          Suivant <Icon name="chevronRight" size={18} />
        </Link>
      ) : null}
    </nav>
  );
}
