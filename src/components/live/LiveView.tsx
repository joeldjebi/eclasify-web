"use client";
import { useLocale, useTranslations } from "next-intl";
import Link from "next/link";
import { useLive, useNow } from "@/lib/client/lives";
import { useMounted } from "@/lib/client/hooks";
import { formatRelative } from "@/lib/format";
import { formatLiveDate, platformLabel, safeEmbedUrl, safeExternalUrl, type LivePublic } from "@/lib/lives";
import { Avatar } from "../Cover";
import { Icon } from "../Icon";
import { LiveAlertButton } from "./LiveAlertButton";
import { LiveBadge, liveBackground, PLATFORM_ICON } from "./LiveCard";
import styles from "./Live.module.css";

/**
 * Page d'un live : lecteur intégré (YouTube, Facebook), carte « Rejoindre » pour TikTok,
 * attente d'un live programmé (bascule seule à l'événement `live.started`), message doux une fois terminé.
 */
export function LiveView({ initial }: { initial: LivePublic }) {
  const t = useTranslations("Lives");
  const locale = useLocale();
  const live = useLive(initial);
  const mounted = useMounted();
  const now = useNow(30_000);
  const embed = safeEmbedUrl(live);
  const external = safeExternalUrl(live.url);
  const platform = platformLabel(live.platform, t("platformFallback"));
  const orgHref = `/e/${live.org.slug}`;
  const bg = { background: liveBackground(live.org.name) };

  let stage: React.ReactNode;
  if (live.status === "ENDED") {
    stage = (
      <div className={styles.stage} style={bg}>
        <Avatar src={live.org.logoUrl} name={live.org.acronym ?? live.org.name} size={72} />
        <p className={styles.stageTitle}>{t("endedTitle")}</p>
        <p className={styles.stageText}>{t("endedText", { name: live.org.name })}</p>
        <Link href={orgHref} className="btn btn-soft">
          <Icon name="church" size={18} /> {t("seeChurch")}
        </Link>
      </div>
    );
  } else if (live.status === "SCHEDULED") {
    const when = mounted ? formatLiveDate(live.scheduledAt, now, locale) : "";
    stage = (
      <div className={styles.stage} style={bg}>
        <Avatar src={live.org.logoUrl} name={live.org.acronym ?? live.org.name} size={72} />
        <p className={styles.stageTitle}>{when ? t("startsAt", { when }) : t("startsSoon")}</p>
        <p className={styles.stageText}>{t("stayHere")}</p>
        <LiveAlertButton orgId={live.org.id} orgName={live.org.name} />
      </div>
    );
  } else if (embed) {
    stage = (
      <div className={styles.player}>
        <iframe
          src={embed}
          title={t("iframeTitle", { title: live.title, platform })}
          allow="autoplay; encrypted-media; picture-in-picture; fullscreen"
          allowFullScreen
          referrerPolicy="strict-origin-when-cross-origin"
        />
      </div>
    );
  } else {
    stage = (
      <div className={styles.stage} style={bg}>
        <Icon name={PLATFORM_ICON[live.platform]} size={44} />
        <p className={styles.stageTitle}>{t("streamedOn", { platform })}</p>
        <p className={styles.stageText}>{t("opensIn", { platform })}</p>
        {external ? (
          <a href={external} target="_blank" rel="noopener noreferrer" className="btn btn-soft">
            <Icon name="external" size={18} /> {t("joinOn", { platform })}
          </a>
        ) : null}
      </div>
    );
  }

  const statusText =
    live.status === "LIVE"
      ? live.startedAt && mounted
        ? t("statusLiveSince", { platform, since: formatRelative(live.startedAt, now, locale) })
        : t("liveOn", { platform })
      : live.status === "SCHEDULED"
        ? mounted && live.scheduledAt
          ? t("statusScheduledAt", { platform, when: formatLiveDate(live.scheduledAt, now, locale) })
          : t("statusOn", { platform })
        : live.endedAt && mounted
          ? t("statusEndedAgo", { platform, ago: formatRelative(live.endedAt, now, locale) })
          : t("statusStreamedOn", { platform });

  return (
    <div className={styles.watch}>
      <div aria-live="polite">{stage}</div>
      <div className={styles.info}>
        <h1 className={styles.title}>{live.title}</h1>
        <p className={styles.statusLine}>
          <LiveBadge live={live} now={mounted ? now : null} />
          <span>{statusText}</span>
        </p>
        <div className={styles.ownerRow}>
          <Link href={orgHref} className={styles.owner}>
            <Avatar src={live.org.logoUrl} name={live.org.acronym ?? live.org.name} size={40} />
            <span>
              <span className={styles.ownerName}>{live.org.name}</span>
              {live.branch ? <span className={styles.ownerSub}>{live.branch.name}</span> : null}
            </span>
          </Link>
          <div className={styles.actions}>
            <Link href={`/live/${live.id}/semer`} className="btn btn-primary btn-sm">
              <Icon name="seed" size={18} /> {t("sow")}
            </Link>
            {live.status !== "SCHEDULED" ? <LiveAlertButton orgId={live.org.id} orgName={live.org.name} /> : null}
            {external && live.status !== "ENDED" && embed ? (
              <a href={external} target="_blank" rel="noopener noreferrer" className="btn btn-ghost btn-sm">
                <Icon name="external" size={18} /> {t("openOn", { platform })}
              </a>
            ) : null}
          </div>
        </div>
        {live.description ? <p className={styles.desc}>{live.description}</p> : null}
      </div>
    </div>
  );
}
