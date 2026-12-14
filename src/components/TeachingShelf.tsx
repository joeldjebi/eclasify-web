import { capRow } from "@/lib/rows";
import type { Teaching } from "@/lib/types";
import { ratioFor, TeachingCard } from "./Cards";
import { SeeAllTile } from "./SeeAll";
import { Shelf, ShelfItem } from "./Shelf";

/**
 * Étagère d'enseignements : cartes uniformes (16:9 si uniquement des vidéos, sinon carrées),
 * 10 au plus puis une tuile « Voir tout » vers `href` (titre cliquable).
 */
export function TeachingShelf({
  title,
  items,
  href,
  total,
  ranked = false,
}: {
  title: string;
  items: Teaching[];
  href?: string;
  total?: number | null;
  ranked?: boolean;
}) {
  if (items.length === 0) return null;
  const row = capRow(items, total);
  const ratio = ratioFor(row.items);
  return (
    <Shelf title={title} href={href} size={ratio === "wide" ? "wide" : "md"}>
      {row.items.map((t, i) => (
        <ShelfItem key={t.id}>
          <TeachingCard teaching={t} ratio={ratio} queue={row.items} rank={ranked ? i + 1 : undefined} />
        </ShelfItem>
      ))}
      {href && row.seeAll ? (
        <ShelfItem>
          <SeeAllTile href={href} total={row.seeAll.total} ratio={ratio === "wide" ? "wide" : "square"} label={title} />
        </ShelfItem>
      ) : null}
    </Shelf>
  );
}
