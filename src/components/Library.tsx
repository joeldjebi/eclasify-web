"use client";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useMemo, useState } from "react";
import { formatAmount, formatClock, formatRelative } from "@/lib/format";
import { messageOf } from "@/lib/errors";
import { useApi, useMounted, useSession } from "@/lib/client/hooks";
import { api } from "@/lib/client/session";
import { getAllProgress, getDemoSeeds, removeLocalProgress } from "@/lib/client/storage";
import { toast } from "@/lib/client/toast";
import type { Follows, HistoryItem, Page, Teaching } from "@/lib/types";
import { ChurchTile, PreacherTile, TeachingRow } from "./Cards";
import { Cover } from "./Cover";
import { EmptyState } from "./EmptyState";
import { Icon } from "./Icon";
import { Grid } from "./Shelf";
import styles from "./Page.module.css";

const TABS = [
  ["recents", "Récents"],
  ["favoris", "Favoris"],
  ["abonnements", "Abonnements"],
  ["semences", "Semences"],
] as const;

function LoginPrompt({ text }: { text: string }) {
  const pathname = usePathname();
  const params = useSearchParams();
  const here = `${pathname}${params.toString() ? `?${params}` : ""}`;
  return (
    <EmptyState icon="user" title="Connectez-vous">
      <p>{text}</p>
      <Link href={`/connexion?next=${encodeURIComponent(here)}`} className="btn btn-primary">
        Se connecter
      </Link>
    </EmptyState>
  );
}

function Recents() {
  const s = useSession();
  const mounted = useMounted();
  const { data, setData, loading, error } = useApi<Page<HistoryItem>>(s.status === "authenticated" ? "me/history?limit=100" : null);
  const [localVersion, setLocalVersion] = useState(0);
  const local = useMemo(() => (mounted ? Object.entries(getAllProgress()) : []), [mounted, localVersion]); // eslint-disable-line react-hooks/exhaustive-deps

  const removeServer = async (id: string) => {
    const prev = data;
    setData(data ? { ...data, items: data.items.filter((x) => x.id !== id) } : data);
    removeLocalProgress(id);
    try {
      await api(`me/history/${id}`, { method: "DELETE", auth: true });
    } catch (e) {
      setData(prev);
      toast(messageOf(e));
    }
  };

  if (s.status === "authenticated") {
    if (loading) return <p className="muted">Chargement…</p>;
    if (error) return <p className="notice">{error}</p>;
    const items = data?.items ?? [];
    if (items.length === 0)
      return (
        <EmptyState icon="clock" title="Rien écouté pour l'instant">
          <p>Les messages que vous écoutez apparaîtront ici, avec votre reprise de lecture.</p>
        </EmptyState>
      );
    return (
      <div className={styles.list}>
        {items.map((h, i) => (
          <TeachingRow
            key={h.id}
            teaching={h}
            queue={items.slice(i + 1) as Teaching[]}
            extra={
              <span style={{ display: "flex", alignItems: "center", gap: 6, flex: "none" }}>
                <span className="faint" style={{ fontSize: 13 }}>
                  {h.progress.completed ? "Terminé" : `À ${formatClock(h.progress.positionSec)}`}
                </span>
                <button type="button" className="icon-btn" aria-label={`Retirer « ${h.title} » de l'historique`} onClick={() => void removeServer(h.id)}>
                  <Icon name="close" size={18} />
                </button>
              </span>
            }
          />
        ))}
      </div>
    );
  }
  if (!mounted) return null;
  if (local.length === 0)
    return (
      <EmptyState icon="clock" title="Rien écouté pour l'instant">
        <p>Les messages que vous écoutez sur cet appareil apparaîtront ici.</p>
      </EmptyState>
    );
  return (
    <div className={styles.list}>
      {local.map(([id, p]) => (
        <div key={id} style={{ display: "flex", alignItems: "center", gap: 14, padding: 8 }}>
          <Link href={`/t/${id}`} style={{ width: 64, flex: "none" }}>
            <Cover src={p.coverUrl} title={p.title ?? ""} />
          </Link>
          <Link href={`/t/${id}`} style={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column" }}>
            <strong style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{p.title}</strong>
            <span className="muted" style={{ fontSize: 13 }}>
              {p.preacher ? `${p.preacher} · ` : ""}
              {p.completed ? "Terminé" : `À ${formatClock(p.positionSec)}`} · {formatRelative(p.updatedAt)}
            </span>
          </Link>
          <button
            type="button"
            className="icon-btn"
            aria-label={`Retirer « ${p.title} » de l'historique`}
            onClick={() => {
              removeLocalProgress(id);
              setLocalVersion((v) => v + 1);
            }}
          >
            <Icon name="close" size={18} />
          </button>
        </div>
      ))}
    </div>
  );
}

function Favoris() {
  const s = useSession();
  const { data, loading, error } = useApi<Page<Teaching>>(s.status === "authenticated" ? "me/likes?limit=100" : null);
  if (s.status === "guest") return <LoginPrompt text="Aimez des messages pour les retrouver ici, sur tous vos appareils." />;
  if (loading || s.status === "unknown") return <p className="muted">Chargement…</p>;
  if (error) return <p className="notice">{error}</p>;
  const items = data?.items ?? [];
  if (items.length === 0)
    return (
      <EmptyState icon="heart" title="Pas encore de favoris">
        <p>Touchez « J&apos;aime » sur un message pour le garder ici.</p>
      </EmptyState>
    );
  return (
    <div className={styles.list}>
      {items.map((t, i) => (
        <TeachingRow key={t.id} teaching={t} queue={items.slice(i + 1)} />
      ))}
    </div>
  );
}

function Abonnements() {
  const s = useSession();
  const { data, loading, error } = useApi<Follows>(s.status === "authenticated" ? "me/follows" : null);
  if (s.status === "guest") return <LoginPrompt text="Suivez vos églises et vos pasteurs pour ne manquer aucun nouveau message." />;
  if (loading || s.status === "unknown") return <p className="muted">Chargement…</p>;
  if (error) return <p className="notice">{error}</p>;
  if (!data || (data.preachers.length === 0 && data.organizations.length === 0))
    return (
      <EmptyState icon="church" title="Aucun abonnement">
        <p>Suivez une église ou un pasteur pour retrouver ici leurs nouveaux messages.</p>
        <Link href="/explorer#eglises" className="btn btn-primary">
          Trouver mon église
        </Link>
      </EmptyState>
    );
  return (
    <>
      {data.organizations.length > 0 ? (
        <section className="section">
          <h2 className="section-title" style={{ marginBottom: 12 }}>
            Églises
          </h2>
          <Grid size="church">
            {data.organizations.map((o) => (
              <ChurchTile key={o.id} org={o} />
            ))}
          </Grid>
        </section>
      ) : null}
      {data.preachers.length > 0 ? (
        <section className="section">
          <h2 className="section-title" style={{ marginBottom: 12 }}>
            Pasteurs
          </h2>
          <Grid size="person">
            {data.preachers.map((p) => (
              <PreacherTile key={p.id} preacher={p} />
            ))}
          </Grid>
        </section>
      ) : null}
    </>
  );
}

function Semences() {
  const mounted = useMounted();
  const seeds = mounted ? getDemoSeeds() : [];
  if (seeds.length === 0)
    return (
      <EmptyState icon="seed" title="Aucune semence">
        <p>Vos semences apparaîtront ici avec leur reçu.</p>
      </EmptyState>
    );
  return (
    <div className={styles.list}>
      <p className="notice" style={{ marginBottom: 12 }}>
        Démonstration : aucun paiement réel n&apos;a été effectué.
      </p>
      {seeds.map((s) => (
        <div key={s.reference} style={{ display: "flex", justifyContent: "space-between", gap: 12, padding: "12px 8px", borderBottom: "1px solid var(--sep)" }}>
          <span style={{ minWidth: 0 }}>
            <strong>{s.orgName}</strong>
            <br />
            <span className="muted" style={{ fontSize: 13 }}>
              {s.title} · {s.method} · {formatRelative(s.at)} · {s.reference}
            </span>
          </span>
          <strong style={{ whiteSpace: "nowrap" }}>{formatAmount(s.amount, s.symbol)}</strong>
        </div>
      ))}
    </div>
  );
}

export function Library() {
  const params = useSearchParams();
  const router = useRouter();
  const tab = TABS.some(([k]) => k === params.get("onglet")) ? (params.get("onglet") as string) : "recents";
  return (
    <div className="page">
      <h1 className={styles.pageTitle}>Bibliothèque</h1>
      <div className={`segmented ${styles.tabs}`} role="tablist" aria-label="Bibliothèque">
        {TABS.map(([k, l]) => (
          <button
            key={k}
            type="button"
            role="tab"
            aria-selected={k === tab}
            className="chip"
            onClick={() => router.replace(k === "recents" ? "/bibliotheque" : `/bibliotheque?onglet=${k}`, { scroll: false })}
          >
            {l}
          </button>
        ))}
      </div>
      <div role="tabpanel" style={{ marginTop: 12 }}>
        {tab === "recents" ? <Recents /> : tab === "favoris" ? <Favoris /> : tab === "abonnements" ? <Abonnements /> : <Semences />}
      </div>
    </div>
  );
}
