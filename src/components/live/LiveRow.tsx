"use client";
import { useTranslations } from "next-intl";
import { useLiveList, useNow } from "@/lib/client/lives";
import { useMounted } from "@/lib/client/hooks";
import { visibleLives, type LivePublic } from "@/lib/lives";
import { Shelf, ShelfItem } from "../Shelf";
import { LiveAlertButton } from "./LiveAlertButton";
import { LiveCard } from "./LiveCard";

/** Rangée « En direct » en haut de l'accueil : seulement s'il y a des lives en cours ou à venir. */
export function LiveRow({ initial }: { initial: LivePublic[] }) {
  const t = useTranslations("Lives");
  const { items } = useLiveList(initial, "lives");
  const now = useNow();
  const mounted = useMounted();
  const list = visibleLives(items, now);
  if (list.length === 0) return null;
  const liveCount = list.filter((l) => l.status === "LIVE").length;
  return (
    <Shelf
      id="en-direct"
      title={t("status.live")}
      size="wide"
      sub={liveCount > 0 ? t("rowLive") : t("rowUpcoming")}
      action={<LiveAlertButton />}
    >
      {list.map((l) => (
        <ShelfItem key={l.id}>
          <LiveCard live={l} now={mounted ? now : null} />
        </ShelfItem>
      ))}
    </Shelf>
  );
}
