"use client";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { useSession } from "@/lib/client/hooks";
import { fullName } from "@/lib/format";
import { Avatar } from "./Cover";
import styles from "./prayer/Prayer.module.css";

/** Photo du compte du fidèle connecté : c’est elle qui s’affiche sur ses profils d’intercesseur et de serviteur. */
export function AccountPhoto() {
  const t = useTranslations("AccountPhoto");
  const { me } = useSession();
  const name = fullName(me) ?? "";
  return (
    <div className={styles.field}>
      <span className={styles.label}>{t("label")}</span>
      <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
        <Avatar src={me?.avatarUrl} name={name} size={64} />
        <div>
          <span className={styles.hint}>{t("hint")}</span>{" "}
          <Link href="/profil" className="link">
            {me?.avatarUrl ? t("change") : t("add")}
          </Link>
        </div>
      </div>
    </div>
  );
}
