"use client";
import Link from "next/link";
import { useMemo } from "react";
import { fullName, greeting } from "@/lib/format";
import { useApi, useMounted, useSession } from "@/lib/client/hooks";
import { getAllProgress } from "@/lib/client/storage";
import type { Follows, HistoryItem, Page, Teaching } from "@/lib/types";
import { TeachingCard } from "./Cards";
import { Cover } from "./Cover";
import { Shelf, ShelfItem } from "./Shelf";
import { TeachingShelf } from "./TeachingShelf";
import styles from "./Home.module.css";

const VERSES: [string, string][] = [
  ["Ps 23.1", "L'Éternel est mon berger : je ne manquerai de rien."],
  ["Jn 14.27", "Je vous laisse la paix, je vous donne ma paix."],
  ["Ph 4.13", "Je puis tout par celui qui me fortifie."],
  ["Es 40.31", "Ceux qui se confient en l'Éternel renouvellent leur force."],
  ["Jos 1.9", "Fortifie-toi et prends courage ; ne t'effraie point."],
  ["Rm 8.28", "Toutes choses concourent au bien de ceux qui aiment Dieu."],
  ["Ps 46.2", "Dieu est pour nous un refuge et un appui."],
  ["Mt 11.28", "Venez à moi, vous tous qui êtes fatigués et chargés."],
  ["Jn 8.12", "Je suis la lumière du monde."],
  ["Pr 3.5", "Confie-toi en l'Éternel de tout ton cœur."],
  ["Ps 119.105", "Ta parole est une lampe à mes pieds."],
  ["Lm 3.23", "Ses compassions se renouvellent chaque matin."],
  ["2 Co 12.9", "Ma grâce te suffit."],
  ["Hé 11.1", "La foi est une ferme assurance des choses qu'on espère."],
];

export function Greeting() {
  const s = useSession();
  const mounted = useMounted();
  const now = mounted ? new Date() : null;
  const first = s.me?.firstName ?? fullName(s.me)?.split(" ")[0];
  const day = now ? Math.floor(now.getTime() / 86_400_000) : 0;
  const [ref, verse] = VERSES[day % VERSES.length];
  return (
    <div className={styles.greet}>
      <h1 className={styles.hello}>
        {now ? greeting(now) : "Bienvenue"}
        {first ? `, ${first}` : ""}
      </h1>
      <p className={styles.verse}>
        <span className={styles.verseRef}>Verset du jour · {ref}</span>
        <span className={styles.verseText}>« {verse} »</span>
      </p>
    </div>
  );
}

/** « Reprendre » : historique du compte, sinon reprise locale du visiteur. */
export function ResumeShelf() {
  const s = useSession();
  const mounted = useMounted();
  const { data } = useApi<Page<HistoryItem>>(s.status === "authenticated" ? "me/history?limit=12" : null);
  const local = useMemo(() => (mounted ? getAllProgress() : {}), [mounted]);

  if (s.status === "authenticated") {
    const items = (data?.items ?? []).filter((h) => !h.progress.completed);
    if (items.length === 0) return null;
    return (
      <Shelf title="Reprendre" href="/bibliotheque" size="md">
        {items.map((h) => (
          <ShelfItem key={h.id}>
            <TeachingCard
              teaching={h}
              queue={items}
              progress={h.progress.durationSec ? h.progress.positionSec / h.progress.durationSec : undefined}
            />
          </ShelfItem>
        ))}
      </Shelf>
    );
  }
  const entries = Object.entries(local)
    .filter(([, p]) => !p.completed && p.title)
    .slice(0, 12);
  if (entries.length === 0) return null;
  return (
    <Shelf title="Reprendre" size="md">
      {entries.map(([id, p]) => (
        <ShelfItem key={id}>
          <Link href={`/t/${id}`} className={styles.resume}>
            <div className={styles.resumeCover}>
              <Cover src={p.coverUrl} title={p.title ?? ""} />
              {p.durationSec ? (
                <span className={styles.bar}>
                  <span style={{ width: `${Math.min(100, (p.positionSec / p.durationSec) * 100)}%` }} />
                </span>
              ) : null}
            </div>
            <span className={styles.resumeTitle}>{p.title}</span>
            <span className={styles.resumeMeta}>{p.preacher ?? ""}</span>
          </Link>
        </ShelfItem>
      ))}
    </Shelf>
  );
}

/** « Nouveautés de vos églises » : messages récents des églises suivies. */
export function FromYourChurches({ pool }: { pool: Teaching[] }) {
  const s = useSession();
  const { data } = useApi<Follows>(s.status === "authenticated" ? "me/follows" : null);
  if (s.status !== "authenticated") {
    return s.status === "guest" ? (
      <section className="section">
        <div className={styles.cta}>
          <div>
            <p className={styles.ctaTitle}>Suivez vos églises</p>
            <p className="muted">Leurs nouveaux messages apparaîtront ici.</p>
          </div>
          <Link href="/connexion?next=/accueil" className="btn btn-gold btn-sm">
            Choisir
          </Link>
        </div>
      </section>
    ) : null;
  }
  if (!data) return null;
  const orgIds = new Set(data.organizations.map((o) => o.id));
  const preacherIds = new Set(data.preachers.map((p) => p.id));
  const items = pool.filter((t) => orgIds.has(t.branch.organization.id) || (t.preacher && preacherIds.has(t.preacher.id)));
  if (items.length === 0) {
    return (
      <section className="section">
        <div className={styles.cta}>
          <div>
            <p className={styles.ctaTitle}>Suivez vos églises</p>
            <p className="muted">Abonnez-vous à une église ou à un pasteur : leurs nouveaux messages apparaîtront ici.</p>
          </div>
          <Link href="/explorer#eglises" className="btn btn-gold btn-sm">
            Choisir
          </Link>
        </div>
      </section>
    );
  }
  return <TeachingShelf title="Nouveautés de vos églises" items={items.slice(0, 16)} />;
}
