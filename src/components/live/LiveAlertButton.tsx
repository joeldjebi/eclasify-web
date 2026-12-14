"use client";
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
  const perm = useNotificationPermission();
  const local = useLocalAlertOrgs();
  const s = useSession();
  const mounted = useMounted();
  if (!mounted || perm === "unsupported") return null;
  if (perm === "denied") {
    return <span className={styles.alertNote}>Les notifications sont désactivées dans votre navigateur.</span>;
  }
  const on = perm === "granted" && (orgId ? local.includes(orgId) : true);

  const click = async () => {
    const p = await askNotificationPermission();
    if (p !== "granted") {
      if (p === "denied") toast("D'accord. Vous pourrez activer les notifications plus tard dans les réglages du navigateur.");
      return;
    }
    if (orgId) {
      const next = !(perm === "granted" && local.includes(orgId));
      setLocalAlert(orgId, next);
      toast(next ? `Vous serez prévenu quand ${orgName ?? "cette église"} sera en direct` : "Vous ne serez plus prévenu pour cette église");
      return;
    }
    toast(
      s.status === "authenticated"
        ? "Vous serez prévenu quand les églises que vous suivez seront en direct"
        : "C'est noté. Touchez « Me prévenir » sur la page d'une église pour suivre ses lives.",
    );
  };

  return (
    <button type="button" className={`btn btn-sm ${on ? "btn-soft" : "btn-ghost"}`} onClick={() => void click()} aria-pressed={on}>
      <Icon name={on ? "check" : "bell"} size={18} />
      {on ? (orgId ? "Vous serez prévenu" : "Alertes activées") : "Me prévenir"}
    </button>
  );
}
