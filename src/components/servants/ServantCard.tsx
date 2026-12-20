import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { formatCount } from "@/lib/format";
import { servantIcon, type ServantCard as Card } from "@/lib/servants";
import { Avatar } from "../Cover";
import { Icon } from "../Icon";
import styles from "../prayer/Prayer.module.css";

/** Pastille du type (« Pasteur », « Prophète »…) avec son icône. */
export function TypeBadge({ type }: { type: Card["type"] }) {
  return (
    <span className={styles.badge} style={{ display: "inline-flex", alignItems: "center", gap: 4 }}>
      <Icon name={servantIcon(type.iconKey)} size={13} /> {type.name}
    </span>
  );
}

/** « Vérifié » : coche bleue + libellé. */
export function VerifiedBadge() {
  const t = useTranslations("Servants");
  return (
    <span className={`${styles.badge} ${styles.badgeGreen}`} style={{ display: "inline-flex", alignItems: "center", gap: 4 }}>
      <Icon name="verified" size={13} filled /> {t("verified")}
    </span>
  );
}

/** Carte de l'annuaire : photo, nom, type, « Vérifié », ville et abonnés. */
export function ServantListCard({ s }: { s: Card }) {
  const tc = useTranslations("Common");
  const locale = useLocale();
  return (
    <li className={styles.post} style={{ listStyle: "none" }}>
      <Link href={`/serviteurs/${s.slug}`} className={styles.pray} style={{ background: "none", padding: 0, color: "inherit", textDecoration: "none" }}>
        <Avatar src={s.photoUrl} name={s.displayName} size={56} />
        <span className={styles.prayBody}>
          <strong style={{ fontSize: 17 }}>{s.displayName}</strong>
          <span className={styles.badges}>
            <TypeBadge type={s.type} />
            {s.verified ? <VerifiedBadge /> : null}
          </span>
          <span className={styles.note}>
            {[[s.city, s.country.name].filter(Boolean).join(", "), tc("followers", { count: s.followers, n: formatCount(s.followers, locale) })].filter(Boolean).join(" · ")}
          </span>
        </span>
      </Link>
    </li>
  );
}
