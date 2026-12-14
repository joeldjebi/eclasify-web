"use client";
import { useLiveList, useNow } from "@/lib/client/lives";
import { useMounted } from "@/lib/client/hooks";
import { visibleLives, type LivePublic } from "@/lib/lives";
import { Icon } from "../Icon";
import feed from "../feed/Feed.module.css";
import { LiveAlertButton } from "./LiveAlertButton";
import { LiveCard } from "./LiveCard";
import styles from "./Live.module.css";

/** Rangée « En direct » en haut de l'accueil : seulement s'il y a des lives en cours ou à venir. */
export function LiveRow({ initial }: { initial: LivePublic[] }) {
  const { items } = useLiveList(initial, "lives");
  const now = useNow();
  const mounted = useMounted();
  const list = visibleLives(items, now);
  if (list.length === 0) return null;
  const liveCount = list.filter((l) => l.status === "LIVE").length;
  return (
    <section className={feed.special} aria-labelledby="en-direct">
      <div className={feed.specialHead}>
        <span className={feed.specialIcon}>
          <Icon name="live" size={20} />
        </span>
        <h2 id="en-direct" className={feed.specialTitle}>
          En direct
        </h2>
        <span className={feed.specialSub}>
          {liveCount > 0 ? "Vos églises diffusent en ce moment" : "Les prochains rendez-vous de vos églises"}
        </span>
        <span className={styles.headAction}>
          <LiveAlertButton />
        </span>
      </div>
      <div className={feed.rowTrack} role="list">
        {list.map((l) => (
          <div key={l.id} role="listitem">
            <LiveCard live={l} now={mounted ? now : null} />
          </div>
        ))}
      </div>
    </section>
  );
}
