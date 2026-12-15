import { describe, expect, it } from "vitest";
import type { Locale } from "@/i18n/config";
import { translatorFor } from "@/i18n/runtime";
import { MESSAGES, setTestLocale } from "@/test/intl";
import {
  alertOrgIds,
  applyEventToLive,
  applyLiveEvent,
  currentLiveOf,
  formatLiveDate,
  isLiveId,
  liveStatus,
  notificationContent,
  realtimeOrigin,
  safeEmbedUrl,
  safeExternalUrl,
  shouldNotify,
  sortLives,
  tiktokProfileUrl,
  toggleId,
  toLiveEvent,
  visibleLives,
  type LivePublic,
} from "../lives";
import { liveSeedTarget } from "../seed";

const ORG = { id: "org-1", name: "Église Grâce", sigle: "EG", acronym: null, slug: "eglise-grace", logoUrl: null };

function live(p: Partial<LivePublic> & { id: string }): LivePublic {
  return {
    platform: "YOUTUBE",
    url: "https://www.youtube.com/watch?v=abc",
    embedUrl: "https://www.youtube.com/embed/abc",
    title: `Culte ${p.id}`,
    description: null,
    status: "LIVE",
    scheduledAt: null,
    startedAt: "2026-12-14T09:00:00.000Z",
    endedAt: null,
    createdAt: "2026-12-14T08:00:00.000Z",
    org: ORG,
    branch: null,
    ...p,
  };
}

const NOW = new Date(2026, 11, 14, 10, 0); // lundi 14 déc. 2026, 10 h (heure locale)

describe("tri et filtre des lives", () => {
  it("met les lives en cours d'abord (plus récent en tête), puis les programmés par date", () => {
    const list = sortLives([
      live({ id: "s2", status: "SCHEDULED", startedAt: null, scheduledAt: "2026-12-16T10:00:00Z" }),
      live({ id: "l1", startedAt: "2026-12-14T08:00:00Z" }),
      live({ id: "s1", status: "SCHEDULED", startedAt: null, scheduledAt: "2026-12-15T10:00:00Z" }),
      live({ id: "l2", startedAt: "2026-12-14T09:30:00Z" }),
    ]);
    expect(list.map((l) => l.id)).toEqual(["l2", "l1", "s1", "s2"]);
  });

  it("garde les lives en cours et les programmés de la fenêtre, jamais les terminés", () => {
    const list = visibleLives(
      [
        live({ id: "fin", status: "ENDED" }),
        live({ id: "loin", status: "SCHEDULED", scheduledAt: new Date(NOW.getTime() + 9 * 86_400_000).toISOString() }),
        live({ id: "proche", status: "SCHEDULED", scheduledAt: new Date(NOW.getTime() + 86_400_000).toISOString() }),
        live({ id: "direct" }),
      ],
      NOW,
    );
    expect(list.map((l) => l.id)).toEqual(["direct", "proche"]);
    expect(visibleLives([live({ id: "loin", status: "SCHEDULED", scheduledAt: "2027-06-01T10:00:00Z" })], NOW, Infinity)).toHaveLength(1);
  });
});

describe("fusion des événements temps réel", () => {
  const base = [live({ id: "a" }), live({ id: "b", status: "SCHEDULED", scheduledAt: "2026-12-15T10:00:00Z" })];

  it("ajoute un live programmé ou qui commence", () => {
    const next = applyLiveEvent(base, { type: "live.scheduled", live: live({ id: "c", status: "SCHEDULED", scheduledAt: "2026-12-14T18:00:00Z" }) });
    expect(next.map((l) => l.id)).toEqual(["a", "c", "b"]);
  });

  it("met à jour un live existant et le replace (programmé → en direct)", () => {
    const next = applyLiveEvent(base, { type: "live.started", live: live({ id: "b", status: "LIVE", startedAt: "2026-12-14T09:45:00Z", title: "Nouveau titre" }) });
    expect(next.map((l) => l.id)).toEqual(["b", "a"]);
    expect(next[0].title).toBe("Nouveau titre");
    expect(next).toHaveLength(2);
  });

  it("retire un live terminé (événement live.ended ou mise à jour au statut ENDED)", () => {
    expect(applyLiveEvent(base, { type: "live.ended", ended: { id: "a", organizationId: "org-1" } }).map((l) => l.id)).toEqual(["b"]);
    expect(applyLiveEvent(base, { type: "live.updated", live: live({ id: "b", status: "ENDED" }) }).map((l) => l.id)).toEqual(["a"]);
  });

  it("ne change rien (même référence) pour un live inconnu qui se termine", () => {
    expect(applyLiveEvent(base, { type: "live.ended", ended: { id: "zz", organizationId: "x" } })).toBe(base);
  });

  it("ignore les lives d'une autre église sur la page église", () => {
    const other = live({ id: "o", org: { ...ORG, id: "org-2" } });
    expect(applyLiveEvent(base, { type: "live.started", live: other }, "org-1")).toBe(base);
    expect(applyLiveEvent(base, { type: "live.started", live: other })).toHaveLength(3);
  });

  it("fait basculer un live affiché seul", () => {
    const scheduled = live({ id: "x", status: "SCHEDULED", startedAt: null });
    const started = applyEventToLive(scheduled, { type: "live.started", live: live({ id: "x" }) });
    expect(started.status).toBe("LIVE");
    expect(applyEventToLive(started, { type: "live.ended", ended: { id: "x", organizationId: "org-1" } }).status).toBe("ENDED");
    expect(applyEventToLive(started, { type: "live.ended", ended: { id: "autre", organizationId: "org-1" } })).toBe(started);
  });

  it("trouve le live en cours d'une église", () => {
    expect(currentLiveOf(base, "org-1")?.id).toBe("a");
    expect(currentLiveOf(base, "org-2")).toBeNull();
  });
});

describe("messages Socket.IO", () => {
  it("valide les données reçues", () => {
    expect(toLiveEvent("live.started", live({ id: "a" }))?.type).toBe("live.started");
    expect(toLiveEvent("live.started", { id: "a" })).toBeNull();
    expect(toLiveEvent("live.ended", { id: "a", organizationId: "o" })).toEqual({ type: "live.ended", ended: { id: "a", organizationId: "o" } });
    expect(toLiveEvent("live.ended", null)).toBeNull();
    expect(toLiveEvent("pong", {})).toBeNull();
  });

  it("déduit l'origine du temps réel de l'adresse de l'API", () => {
    expect(realtimeOrigin("https://api.3virgules.online/api/v1")).toBe("https://api.3virgules.online");
    expect(realtimeOrigin("http://localhost:3000/api/v1")).toBe("http://localhost:3000");
    expect(realtimeOrigin("pas une adresse")).toBeNull();
  });
});

describe("dates et statuts", () => {
  /** Libellé affiché par les cartes : `Lives.status.<clé>` traduit. */
  const statusLabel = (l: Pick<LivePublic, "status" | "scheduledAt">, locale: Locale = "fr") => {
    const st = liveStatus(l, NOW, locale);
    return translatorFor(MESSAGES[locale], locale, "Lives")(`status.${st.key}`, { when: st.when });
  };
  const at = (d: number, h: number, m = 0) => new Date(2026, 11, d, h, m).toISOString();

  it("formate la date prévue en heure locale", () => {
    expect(formatLiveDate(at(14, 18, 30), NOW)).toBe("aujourd’hui 18 h 30");
    expect(formatLiveDate(at(15, 9), NOW)).toBe("demain 9 h");
    expect(formatLiveDate(at(19, 10), NOW)).toBe("sam. 19 déc. 10 h");
    expect(formatLiveDate(new Date(2027, 0, 3, 10).toISOString(), NOW)).toBe("3 janv. 2027 10 h");
    expect(formatLiveDate(null, NOW)).toBe("");
    expect(formatLiveDate("n'importe quoi", NOW)).toBe("");
  });

  it("donne un libellé de statut doux", () => {
    expect(statusLabel({ status: "LIVE", scheduledAt: null })).toBe("En direct");
    expect(statusLabel({ status: "SCHEDULED", scheduledAt: at(15, 9) })).toBe("Programmé · demain 9 h");
    expect(statusLabel({ status: "SCHEDULED", scheduledAt: null })).toBe("Programmé");
    expect(statusLabel({ status: "ENDED", scheduledAt: null })).toBe("Terminé");
  });

  it("en anglais : dates Intl et statuts traduits", () => {
    expect(formatLiveDate(at(14, 18, 30), NOW, "en")).toBe("today 6:30 PM");
    expect(formatLiveDate(at(15, 9), NOW, "en")).toBe("tomorrow 9 AM");
    expect(formatLiveDate(at(19, 10), NOW, "en")).toBe("Sat, Dec 19 10 AM");
    expect(formatLiveDate(new Date(2027, 0, 3, 10).toISOString(), NOW, "en")).toBe("Jan 3, 2027 10 AM");
    expect(statusLabel({ status: "LIVE", scheduledAt: null }, "en")).toBe("Live");
    expect(statusLabel({ status: "SCHEDULED", scheduledAt: at(15, 9) }, "en")).toBe("Scheduled · tomorrow 9 AM");
    expect(statusLabel({ status: "ENDED", scheduledAt: null }, "en")).toBe("Ended");
  });

  it("notification dans la langue de l'interface", () => {
    setTestLocale("en");
    expect(notificationContent(live({ id: "n2", title: "Praise service" })).title).toBe("Église Grâce is live");
  });
});

describe("notifications", () => {
  const ids = alertOrgIds(["org-1"], ["org-3"]);

  it("réunit les églises suivies et les choix locaux", () => {
    expect([...alertOrgIds(["a", "b"], ["b", "c"])].sort()).toEqual(["a", "b", "c"]);
  });

  it("ne notifie qu'avec l'autorisation, pour une église suivie, une seule fois", () => {
    const l = live({ id: "n1" });
    expect(shouldNotify(l, ids, { permission: "granted" })).toBe(true);
    expect(shouldNotify(l, ids, { permission: "default" })).toBe(false);
    expect(shouldNotify(l, ids, { permission: "denied" })).toBe(false);
    expect(shouldNotify(l, ids, { permission: "granted", alreadyNotified: new Set(["n1"]) })).toBe(false);
    expect(shouldNotify(live({ id: "n2", org: { ...ORG, id: "org-9" } }), ids, { permission: "granted" })).toBe(false);
    expect(shouldNotify(live({ id: "n3", org: { ...ORG, id: "org-3" } }), ids, { permission: "granted" })).toBe(true);
    expect(shouldNotify(live({ id: "n4", status: "SCHEDULED" }), ids, { permission: "granted" })).toBe(false);
  });

  it("prépare le contenu de la notification (clic → page du live)", () => {
    expect(notificationContent(live({ id: "n1", title: "Culte de louange" }))).toEqual({
      title: "Église Grâce est en direct",
      body: "Culte de louange",
      tag: "live-n1",
      url: "/live/n1",
    });
  });

  it("bascule une église dans la liste locale sans doublon", () => {
    expect(toggleId(["a"], "b", true)).toEqual(["a", "b"]);
    expect(toggleId(["a", "b"], "b", true)).toEqual(["a", "b"]);
    expect(toggleId(["a", "b"], "a", false)).toEqual(["b"]);
  });
});

describe("liens et lecteur", () => {
  it("n'intègre que YouTube et Facebook", () => {
    expect(safeEmbedUrl(live({ id: "y" }))).toBe("https://www.youtube.com/embed/abc");
    const fb = "https://www.facebook.com/plugins/video.php?href=https%3A%2F%2Fwww.facebook.com%2Feglise%2Fvideos%2F1";
    expect(safeEmbedUrl({ platform: "FACEBOOK", embedUrl: fb })).toBe(fb);
    expect(safeEmbedUrl({ platform: "TIKTOK", embedUrl: null })).toBeNull();
    expect(safeEmbedUrl({ platform: "YOUTUBE", embedUrl: "https://evil.example/embed/abc" })).toBeNull();
    expect(safeEmbedUrl({ platform: "YOUTUBE", embedUrl: null })).toBeNull();
  });

  it("n'ouvre que des liens https", () => {
    expect(safeExternalUrl("https://www.tiktok.com/@eglise/live")).toBe("https://www.tiktok.com/@eglise/live");
    expect(safeExternalUrl("javascript:alert(1)")).toBeNull();
    expect(safeExternalUrl("http://exemple.ci")).toBeNull();
    expect(safeExternalUrl(null)).toBeNull();
    expect(tiktokProfileUrl("@eglise.grace")).toBe("https://www.tiktok.com/@eglise.grace");
    expect(tiktokProfileUrl("pas valide/")).toBeNull();
    expect(tiktokProfileUrl(null)).toBeNull();
  });

  it("accepte des identifiants de live simples uniquement", () => {
    expect(isLiveId("3f2c9a1e-0000-4000-8000-000000000001")).toBe(true);
    expect(isLiveId("../admin")).toBe(false);
  });

  it("prépare la semence pendant un live, au bénéfice de son église", () => {
    const t = liveSeedTarget(live({ id: "s" }));
    expect(t).toMatchObject({ orgName: "Église Grâce", kicker: "kickerLiveNow", backLabel: "backLiveNow", backHref: "/live/s" });
  });
});
