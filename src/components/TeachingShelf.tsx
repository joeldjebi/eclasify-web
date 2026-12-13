import { ratioFor, TeachingCard } from "./Cards";
import { Shelf, ShelfItem } from "./Shelf";
import type { Teaching } from "@/lib/types";

/** Étagère d'enseignements : cartes uniformes (16:9 si uniquement des vidéos, sinon carrées). */
export function TeachingShelf({
  title,
  items,
  href,
  ranked = false,
}: {
  title: string;
  items: Teaching[];
  href?: string;
  ranked?: boolean;
}) {
  if (items.length === 0) return null;
  const ratio = ratioFor(items);
  return (
    <Shelf title={title} href={href} size={ratio === "wide" ? "wide" : "md"}>
      {items.map((t, i) => (
        <ShelfItem key={t.id}>
          <TeachingCard teaching={t} ratio={ratio} queue={items} rank={ranked ? i + 1 : undefined} />
        </ShelfItem>
      ))}
    </Shelf>
  );
}
