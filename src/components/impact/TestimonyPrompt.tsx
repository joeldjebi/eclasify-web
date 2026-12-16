"use client";
import { useTranslations } from "next-intl";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { usePlayer, usePlayerTime, useSession } from "@/lib/client/hooks";
import { fetchEligibility } from "@/lib/client/testimony";
import { fetchImpact, useImpact } from "@/lib/client/impact";
import { flushProgressNow, getHeardSecFor } from "@/lib/client/player";
import { markTestimonyPrompted, wasTestimonyPrompted } from "@/lib/client/storage";
import type { ImpactSummary } from "@/lib/impact";
import { promptKey, reachedThreshold, TESTIMONY_FORMATS, type TestimonyFormat } from "@/lib/testimony";
import { useRequireAuth } from "../Engagement";
import { Icon, type IconName } from "../Icon";
import { ImpactSheet } from "./ImpactSheet";
import { useImpactT } from "./useImpactT";
import styles from "./Impact.module.css";

// ── Relance « Ce message vous a parlé ? » : une seule fois par message et par fidèle ──
// L'état « relance visible » est partagé entre le lecteur plein écran, le mini-lecteur et la
// page du message ; la mémoire « déjà relancé » est en stockage local (par compte).

let promptId: string | null = null;
const listeners = new Set<() => void>();
const setPromptId = (id: string | null) => {
  promptId = id;
  listeners.forEach((l) => l());
};
const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

/** Pour les tests : efface la relance affichée. */
export const __resetPrompt = () => setPromptId(null);

const MAX_CHECKS = 3;

/**
 * Surveille l'écoute : dès que 80 % du message sont réellement écoutés (mesure du lecteur), vérifie
 * auprès de l'API que le fidèle peut témoigner, puis affiche la relance, une seule fois.
 * À monter une fois, avec le lecteur.
 */
export function TestimonyPromptWatcher() {
  const session = useSession();
  const p = usePlayer();
  usePlayerTime(); // le temps écouté avance avec la lecture
  const checks = useRef(new Map<string, number>());
  const retryAt = useRef(new Map<string, number>());
  const busy = useRef(false);
  const t = p.current;
  const userId = session.me?.id ?? null;

  const heard = t ? getHeardSecFor(t.id) : 0;
  const ready = session.status === "authenticated" && !!userId && !!t?.mediaKind && reachedThreshold(heard, t?.durationSec);
  const id = t?.id ?? null;

  useEffect(() => {
    if (!ready || !id || !userId || busy.current) return;
    if (wasTestimonyPrompted(promptKey(userId, id))) return;
    if ((checks.current.get(id) ?? 0) >= MAX_CHECKS || (retryAt.current.get(id) ?? 0) > Date.now()) return;
    busy.current = true;
    const attempt = (checks.current.get(id) ?? 0) + 1;
    checks.current.set(id, attempt);
    (async () => {
      try {
        await flushProgressNow();
        const e = await fetchEligibility(id);
        if (e.hasTestimony) {
          markTestimonyPrompted(promptKey(userId, id));
        } else if (e.eligible) {
          markTestimonyPrompted(promptKey(userId, id));
          setPromptId(id);
        } else if (e.reason === "NOT_ENOUGH_LISTENED" && attempt < MAX_CHECKS) {
          // Le serveur a un peu de retard sur le lecteur : nouvel essai dans 20 s
          retryAt.current.set(id, Date.now() + 20_000);
        } else {
          markTestimonyPrompted(promptKey(userId, id));
        }
      } catch {
        // API injoignable : on réessaiera plus tard
      } finally {
        busy.current = false;
      }
    })();
  }, [ready, id, userId, heard]);

  return null;
}

const FORMAT_ICON: Record<TestimonyFormat, IconName> = { TEXT: "edit", VOICE: "mic", VIDEO: "video" };

/**
 * Carte douce « Ce message vous a parlé ? 🙏 Témoigner » avec les choix Écrire, Note vocale et
 * Vidéo. N'apparaît que pour le message concerné, une seule fois.
 */
export function TestimonyPromptCard({
  teachingId,
  onChoose,
  dark = false,
  title,
}: {
  teachingId: string;
  onChoose: (f: TestimonyFormat) => void;
  dark?: boolean;
  /** Titre du message, rappelé quand la carte s'affiche hors de sa page (barre de lecture). */
  title?: string;
}) {
  const shown = useSyncExternalStore(
    subscribe,
    () => promptId,
    () => null,
  );
  const t = useImpactT();
  if (shown !== teachingId) return null;
  return (
    <section className={`${styles.prompt} ${dark ? styles.promptDark : ""}`} aria-label={t("promptRegion")} data-testid="testimony-prompt">
      <div className={styles.promptHead}>
        <p className={styles.promptTitle}>
          {t("promptTitle")}
          {title ? (
            <span className={styles.promptBody} style={{ display: "block", fontWeight: 600 }}>
              « {title} »
            </span>
          ) : null}
          <span className={styles.promptBody} style={{ display: "block" }}>
            {t("promptBody")}
          </span>
        </p>
        <button type="button" className={styles.promptClose} onClick={() => setPromptId(null)} aria-label={t("promptLater")}>
          <Icon name="close" size={14} strokeWidth={2.4} />
        </button>
      </div>
      <div className={styles.promptChoices} role="group" aria-label={t("formatGroup")}>
        {TESTIMONY_FORMATS.map((f) => (
          <button
            key={f}
            type="button"
            className={styles.promptChoice}
            onClick={() => {
              setPromptId(null);
              onChoose(f);
            }}
          >
            <Icon name={FORMAT_ICON[f]} size={16} /> {t(`formats.${f}`)}
          </button>
        ))}
      </div>
    </section>
  );
}

/** Ouvre la feuille de témoignage depuis le lecteur (en dehors de la page du message : sans ImpactProvider). */
function StandaloneSheet({ teachingId, format, onClose }: { teachingId: string; format: TestimonyFormat; onClose: () => void }) {
  const [summary, setSummary] = useState<ImpactSummary | null | undefined>(undefined);
  useEffect(() => {
    const ctrl = new AbortController();
    fetchImpact(teachingId, ctrl.signal)
      .then(setSummary)
      .catch(() => setSummary(null));
    return () => ctrl.abort();
  }, [teachingId]);
  if (summary === undefined) return null;
  return <ImpactSheet target={{ kind: "teaching", id: teachingId }} initialFormat={format} mine={summary?.mine ?? null} onClose={onClose} onSaved={() => undefined} onRemoved={() => undefined} />;
}

/**
 * Lanceur de la feuille de témoignage : sur la page du message (ImpactProvider), il utilise sa
 * feuille ; ailleurs (lecteur plein écran, mini-lecteur), il affiche la sienne.
 */
export function useTestimonyLauncher(teachingId: string) {
  const store = useImpact();
  const requireAuth = useRequireAuth();
  const t = useImpactT();
  const [format, setFormat] = useState<TestimonyFormat | null>(null);
  const open = (f: TestimonyFormat = "TEXT") => {
    if (!requireAuth(t("login"))) return;
    if (store) store.openSheet(f);
    else setFormat(f);
  };
  const sheet = format ? <StandaloneSheet teachingId={teachingId} format={format} onClose={() => setFormat(null)} /> : null;
  return { open, sheet };
}

/** Action « Témoigner » de la ligne d'actions (lecteur et page du message). */
export function TestimonyButton({ teachingId, dark = false, className = "" }: { teachingId: string; dark?: boolean; className?: string }) {
  const tr = useTranslations("Impact");
  const launcher = useTestimonyLauncher(teachingId);
  return (
    <>
      <button
        type="button"
        className={`${styles.testify} ${dark ? styles.testifyDark : ""} ${className}`}
        onClick={() => launcher.open("TEXT")}
        aria-label={tr("testifyLabel")}
        aria-haspopup="dialog"
        data-testid="testify-button"
      >
        <Icon name="handHeart" size={18} />
        <span className={styles.testifyText}>{tr("testify")}</span>
      </button>
      {launcher.sheet}
    </>
  );
}
