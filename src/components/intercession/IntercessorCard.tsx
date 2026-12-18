import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { formatDate, truncate } from "@/lib/format";
import type { PublicIntercessor } from "@/lib/intercession";
import { Avatar } from "../Cover";
import styles from "../prayer/Prayer.module.css";

/** Stats publiques : sujets portés, exaucés, assiduité. */
export function PublicStatsLine({ stats }: { stats: PublicIntercessor["stats"] }) {
  const t = useTranslations("IntercessorsPublic");
  return (
    <p className={styles.note}>
      {t("carried", { count: stats.requestsCarried })} · {t("answeredCount", { count: stats.answered })}
      {stats.attendanceRate !== null ? ` · ${t("attendance", { rate: stats.attendanceRate })}` : ""}
    </p>
  );
}

/** Carte de l'annuaire : photo ou initiales, nom, église, présentation courte, stats. */
export function IntercessorCard({ i }: { i: PublicIntercessor }) {
  const t = useTranslations("IntercessorsPublic");
  const locale = useLocale() === "en" ? "en" : "fr";
  return (
    <li className={styles.post} style={{ listStyle: "none" }}>
      <Link href={`/intercesseurs/${i.id}`} className={styles.pray} style={{ background: "none", padding: 0, color: "inherit", textDecoration: "none" }}>
        <Avatar src={i.photoUrl} name={i.displayName} size={56} />
        <span className={styles.prayBody}>
          <strong style={{ fontSize: 17 }}>{i.displayName}</strong>
          <span className={styles.note}>
            {[i.organization?.name, i.country.name, t("since", { date: formatDate(i.since, locale, { day: undefined }) })].filter(Boolean).join(" · ")}
          </span>
          {i.bio ? <span className="muted">{truncate(i.bio, 140)}</span> : null}
          <PublicStatsLine stats={i.stats} />
        </span>
      </Link>
    </li>
  );
}
