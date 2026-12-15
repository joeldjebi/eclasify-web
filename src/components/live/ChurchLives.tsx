"use client";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { useLiveList, useNow } from "@/lib/client/lives";
import { useMounted } from "@/lib/client/hooks";
import { currentLiveOf, visibleLives, type LivePublic } from "@/lib/lives";
import { LiveCard } from "./LiveCard";
import styles from "./Live.module.css";

const pathOf = (orgId: string) => `organizations/${encodeURIComponent(orgId)}/lives`;

/** Badge « LIVE » de l'en-tête d'une église : lien vers le live en cours (mis à jour en temps réel). */
export function ChurchLiveBadge({ orgId, initial, isLive }: { orgId: string; initial: LivePublic[]; isLive: boolean }) {
  const t = useTranslations("Lives");
  const { items, synced } = useLiveList(initial, pathOf(orgId), orgId);
  const current = currentLiveOf(items, orgId);
  // Avant la première mise à jour, on se fie aussi à l'indicateur du catalogue
  if (!current && !(isLive && !synced)) return null;
  return (
    <Link href={current ? `/live/${current.id}` : "#lives"} className={styles.liveLink} aria-label={t("watchNow")}>
      <span className={styles.badgeLive}>{t("badgeLive")}</span>
    </Link>
  );
}

/** Lives en cours et à venir d'une église (page église), mis à jour en temps réel. */
export function ChurchLives({ orgId, initial }: { orgId: string; initial: LivePublic[] }) {
  const t = useTranslations("Lives");
  const { items } = useLiveList(initial, pathOf(orgId), orgId);
  const now = useNow();
  const mounted = useMounted();
  const list = visibleLives(items, now, Number.POSITIVE_INFINITY);
  if (list.length === 0) return null;
  return (
    <section id="lives" className={`section ${styles.churchLives}`} aria-labelledby="l-t">
      <div className={styles.churchHead}>
        <h2 id="l-t" className="section-title">
          {list.some((l) => l.status === "LIVE") ? t("status.live") : t("upcoming")}
        </h2>
      </div>
      <div className={styles.grid}>
        {list.map((l) => (
          <LiveCard key={l.id} live={l} now={mounted ? now : null} showOrg={false} />
        ))}
      </div>
    </section>
  );
}
