"use client";
import { useTranslations } from "next-intl";
import { askNotificationPermission, setLocalAlert, useLocalAlertOrgs, useNotificationPermission } from "@/lib/client/lives";
import { useMounted, useSession } from "@/lib/client/hooks";
import { toast } from "@/lib/client/toast";
import { Icon } from "../Icon";
import styles from "./Live.module.css";

/**
 * « Me prévenir » : demande l'autorisation des notifications au clic (jamais automatiquement).
 * Avec `orgId` (page église) : ajoute ou retire l'église de la liste locale.
 * Sans `orgId` (rangée « En direct ») : active les alertes pour les églises suivies.
 */
export function LiveAlertButton({ orgId, orgName }: { orgId?: string; orgName?: string }) {
  const t = useTranslations("Lives");
  const perm = useNotificationPermission();
  const local = useLocalAlertOrgs();
  const s = useSession();
  const mounted = useMounted();
  if (!mounted || perm === "unsupported") return null;
  if (perm === "denied") {
    return <span className={styles.alertNote}>{t("notificationsBlocked")}</span>;
  }
  const on = perm === "granted" && (orgId ? local.includes(orgId) : true);

  const click = async () => {
    const p = await askNotificationPermission();
    if (p !== "granted") {
      if (p === "denied") toast(t("notificationsLater"));
      return;
    }
    if (orgId) {
      const next = !(perm === "granted" && local.includes(orgId));
      setLocalAlert(orgId, next);
      toast(next ? (orgName ? t("alertOn", { name: orgName }) : t("alertOnThisChurch")) : t("alertOff"));
      return;
    }
    toast(
      s.status === "authenticated"
        ? t("alertFollowed")
        : t("alertGuest"),
    );
  };

  return (
    <button type="button" className={`btn btn-sm ${on ? "btn-soft" : "btn-ghost"}`} onClick={() => void click()} aria-pressed={on}>
      <Icon name={on ? "check" : "bell"} size={18} />
      {on ? (orgId ? t("alertSet") : t("alertsEnabled")) : t("notifyMe")}
    </button>
  );
}
