"use client";
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useMemo, useState } from "react";
import { formatAmount, formatClock, formatRelative } from "@/lib/format";
import { messageOf } from "@/lib/errors";
import { useApi, useMounted, useSession } from "@/lib/client/hooks";
import { api } from "@/lib/client/session";
import { getAllProgress, removeLocalProgress } from "@/lib/client/storage";
import { toast } from "@/lib/client/toast";
import { currentMonthRange, seedOutcome, seedPaid, seedsOfMonth, seedsTotal, type SeedView } from "@/lib/seed";
import type { Follows, HistoryItem, Page, Teaching } from "@/lib/types";
import { ChurchTile, PreacherTile, TeachingRow } from "./Cards";
import { Cover } from "./Cover";
import { EmptyState } from "./EmptyState";
import { Icon } from "./Icon";
import { MyOrders } from "./MyOrders";
import { Grid } from "./Shelf";
import styles from "./Page.module.css";

/** Onglet (valeur dans l'adresse) → libellé de l'espace « Nav ». */
const TABS = [
  ["recents", "recent"],
  ["favoris", "favorites"],
  ["abonnements", "following"],
  ["semences", "seeds"],
  ["achats", "purchases"],
] as const;

function LoginPrompt({ text }: { text: string }) {
  const pathname = usePathname();
  const params = useSearchParams();
  const t = useTranslations("Library");
  const here = `${pathname}${params.toString() ? `?${params}` : ""}`;
  return (
    <EmptyState icon="user" title={t("signInTitle")}>
      <p>{text}</p>
      <Link href={`/connexion?next=${encodeURIComponent(here)}`} className="btn btn-primary">
        {t("signIn")}
      </Link>
    </EmptyState>
  );
}

function Recents() {
  const t = useTranslations("Library");
  const locale = useLocale();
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
    if (loading) return <p className="muted">{t("loading")}</p>;
    if (error) return <p className="notice">{error}</p>;
    const items = data?.items ?? [];
    if (items.length === 0)
      return (
        <EmptyState icon="clock" title={t("recentEmptyTitle")}>
          <p>{t("recentEmptyText")}</p>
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
                  {h.progress.completed ? t("finished") : t("resumeAt", { time: formatClock(h.progress.positionSec) })}
                </span>
                <button type="button" className="icon-btn" aria-label={t("removeFromHistory", { title: h.title })} onClick={() => void removeServer(h.id)}>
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
      <EmptyState icon="clock" title={t("recentEmptyTitle")}>
        <p>{t("recentEmptyLocal")}</p>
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
              {p.completed ? t("finished") : t("resumeAt", { time: formatClock(p.positionSec) })} · {formatRelative(p.updatedAt, undefined, locale)}
            </span>
          </Link>
          <button
            type="button"
            className="icon-btn"
            aria-label={t("removeFromHistory", { title: p.title ?? "" })}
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
  const t = useTranslations("Library");
  const s = useSession();
  const { data, loading, error } = useApi<Page<Teaching>>(s.status === "authenticated" ? "me/likes?limit=100" : null);
  if (s.status === "guest") return <LoginPrompt text={t("favoritesSignIn")} />;
  if (loading || s.status === "unknown") return <p className="muted">{t("loading")}</p>;
  if (error) return <p className="notice">{error}</p>;
  const items = data?.items ?? [];
  if (items.length === 0)
    return (
      <EmptyState icon="heart" title={t("favoritesEmptyTitle")}>
        <p>{t("favoritesEmptyText")}</p>
      </EmptyState>
    );
  return (
    <div className={styles.list}>
      {items.map((item, i) => (
        <TeachingRow key={item.id} teaching={item} queue={items.slice(i + 1)} />
      ))}
    </div>
  );
}

function Abonnements() {
  const t = useTranslations("Library");
  const s = useSession();
  const { data, loading, error } = useApi<Follows>(s.status === "authenticated" ? "me/follows" : null);
  if (s.status === "guest") return <LoginPrompt text={t("followingSignIn")} />;
  if (loading || s.status === "unknown") return <p className="muted">{t("loading")}</p>;
  if (error) return <p className="notice">{error}</p>;
  if (!data || (data.preachers.length === 0 && data.organizations.length === 0))
    return (
      <EmptyState icon="church" title={t("followingEmptyTitle")}>
        <p>{t("followingEmptyText")}</p>
        <Link href="/explorer#eglises" className="btn btn-primary">
          {t("findChurch")}
        </Link>
      </EmptyState>
    );
  return (
    <>
      {data.organizations.length > 0 ? (
        <section className="section">
          <h2 className="section-title" style={{ marginBottom: 12 }}>
            {t("churches")}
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
            {t("pastors")}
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
  const t = useTranslations("Library");
  const locale = useLocale();
  const s = useSession();
  // Seulement le mois en cours (fuseau de l'appareil) : solde et liste
  const range = useMemo(() => currentMonthRange(), []);
  const { data, loading, error } = useApi<{ items: SeedView[] }>(
    s.status === "authenticated" ? `me/seeds?limit=50&from=${encodeURIComponent(range.from)}&to=${encodeURIComponent(range.to)}` : null,
  );
  if (s.status === "guest") return <LoginPrompt text={t("seedsSignIn")} />;
  if (loading) return <p className="muted">{t("loading")}</p>;
  if (error) return <p className="notice">{t("seedsLoadError")}</p>;
  const seeds = seedsOfMonth(data?.items ?? []);
  const month = new Intl.DateTimeFormat(locale, { month: "long", year: "numeric" }).format(new Date());
  if (seeds.length === 0)
    return (
      <EmptyState icon="seed" title={t("seedsEmptyTitle")}>
        <p>{t("seedsEmptyText")}</p>
      </EmptyState>
    );
  return (
    <div className={styles.list}>
      <p className="muted" style={{ margin: "0 8px 8px" }}>
        {t("seedsTotalMonth", { month })} <strong>{formatAmount(seedsTotal(seeds), seeds[0]?.currencySymbol, locale)}</strong>
      </p>
      {seeds.map((x) => {
        const outcome = seedOutcome(x.status);
        return (
          <div key={x.id} style={{ display: "flex", justifyContent: "space-between", gap: 12, padding: "12px 8px", borderBottom: "1px solid var(--sep)" }}>
            <span style={{ minWidth: 0 }}>
              <strong>{x.organization.name}</strong>
              <br />
              <span className="muted" style={{ fontSize: 13 }}>
                {x.target.title} · {formatRelative(x.paidAt ?? x.createdAt, undefined, locale)} ·{" "}
                {outcome === "success" ? `${t("seedReceipt")} ${x.receipt?.number ?? x.reference}` : outcome === "pending" ? t("seedPending") : t("seedFailed")}
              </span>
            </span>
            <strong style={{ whiteSpace: "nowrap", opacity: outcome === "success" ? 1 : 0.55 }}>{formatAmount(seedPaid(x), x.currencySymbol, locale)}</strong>
          </div>
        );
      })}
    </div>
  );
}

function Achats() {
  const t = useTranslations("Library");
  return <MyOrders signIn={<LoginPrompt text={t("ordersSignIn")} />} />;
}

export function Library() {
  const t = useTranslations("Nav");
  const params = useSearchParams();
  const router = useRouter();
  const tab = TABS.some(([k]) => k === params.get("onglet")) ? (params.get("onglet") as string) : "recents";
  return (
    <div className="page">
      <h1 className={styles.pageTitle}>{t("library")}</h1>
      <div className={`segmented ${styles.tabs}`} role="tablist" aria-label={t("library")}>
        {TABS.map(([k, l]) => (
          <button
            key={k}
            type="button"
            role="tab"
            aria-selected={k === tab}
            className="chip"
            onClick={() => router.replace(k === "recents" ? "/bibliotheque" : `/bibliotheque?onglet=${k}`, { scroll: false })}
          >
            {t(l)}
          </button>
        ))}
      </div>
      <div role="tabpanel" style={{ marginTop: 12 }}>
        {tab === "recents" ? <Recents /> : tab === "favoris" ? <Favoris /> : tab === "abonnements" ? <Abonnements /> : tab === "achats" ? <Achats /> : <Semences />}
      </div>
    </div>
  );
}
