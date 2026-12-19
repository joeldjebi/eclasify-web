"use client";
import { useRouter } from "next/navigation";
import { useEffect, useRef } from "react";
import { useAlertOrgIds, useNotificationPermission } from "@/lib/client/lives";
import { subscribeLives } from "@/lib/client/realtime";
import { notificationContent, shouldNotify } from "@/lib/lives";

const notified = new Set<string>();

/**
 * Notifications navigateur quand un live commence pour une église suivie (compte) ou choisie
 * localement (« Me prévenir »). Ne se connecte au temps réel que si l'autorisation est déjà donnée.
 */
export function LiveNotifier() {
  const perm = useNotificationPermission();
  const ids = useAlertOrgIds();
  const router = useRouter();
  const idsRef = useRef(ids);
  useEffect(() => {
    idsRef.current = ids;
  }, [ids]);
  const active = perm === "granted" && ids.size > 0;

  useEffect(() => {
    if (!active) return;
    return subscribeLives((ev) => {
      if (ev.type !== "live.started") return;
      if (!shouldNotify(ev.live, idsRef.current, { permission: Notification.permission, alreadyNotified: notified })) return;
      notified.add(ev.live.id);
      const c = notificationContent(ev.live);
      try {
        const n = new Notification(c.title, { body: c.body, tag: c.tag, icon: ev.live.org.logoUrl ?? "/icon-192.png" });
        n.onclick = () => {
          window.focus();
          router.push(c.url);
          n.close();
        };
      } catch {
        // Certains navigateurs mobiles exigent un service worker : pas de notification, sans gêne
      }
    });
  }, [active, router]);

  return null;
}
