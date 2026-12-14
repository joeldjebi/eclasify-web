"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { formatCount, formatRelative } from "@/lib/format";
import { messageOf } from "@/lib/errors";
import { useSession } from "@/lib/client/hooks";
import { api } from "@/lib/client/session";
import { toast } from "@/lib/client/toast";
import type { Comment, CommentBadge, CommentsPage, Page } from "@/lib/types";
import { Avatar } from "./Cover";
import { Icon } from "./Icon";
import { Popover } from "./player/Menus";
import styles from "./Comments.module.css";

const REASONS: { code: string; label: string }[] = [
  { code: "SPAM", label: "Indésirable (spam)" },
  { code: "ABUSE", label: "Insulte ou harcèlement" },
  { code: "HATE", label: "Propos haineux" },
  { code: "OFF_TOPIC", label: "Hors sujet" },
  { code: "OTHER", label: "Autre raison" },
];

function Badge({ badge }: { badge: CommentBadge }) {
  if (badge === "PREACHER") return <span className={`${styles.badge} ${styles.badgeAccent}`}>Pasteur</span>;
  if (badge === "CHURCH_STAFF") return <span className={styles.badge}>Équipe de l&apos;église</span>;
  return null;
}

function Composer({
  placeholder,
  initial = "",
  onSubmit,
  onCancel,
  autoFocus,
  submitLabel = "Publier",
}: {
  placeholder: string;
  initial?: string;
  onSubmit: (body: string) => Promise<boolean>;
  onCancel?: () => void;
  autoFocus?: boolean;
  submitLabel?: string;
}) {
  const [body, setBody] = useState(initial);
  const [busy, setBusy] = useState(false);
  const left = 1000 - body.length;
  return (
    <form
      className={styles.composer}
      onSubmit={async (e) => {
        e.preventDefault();
        if (!body.trim() || busy) return;
        setBusy(true);
        const ok = await onSubmit(body.trim());
        setBusy(false);
        if (ok) setBody("");
      }}
    >
      <textarea
        className={styles.textarea}
        value={body}
        onChange={(e) => setBody(e.target.value.slice(0, 1000))}
        placeholder={placeholder}
        aria-label={placeholder}
        rows={2}
        autoFocus={autoFocus}
        maxLength={1000}
      />
      <div className={styles.composerRow}>
        <span className={styles.counter} aria-live="polite">
          {left < 120 ? `${left} caractères restants` : ""}
        </span>
        {onCancel ? (
          <button type="button" className="btn btn-ghost btn-sm" onClick={onCancel}>
            Annuler
          </button>
        ) : null}
        <button type="submit" className="btn btn-primary btn-sm" disabled={!body.trim() || busy}>
          {submitLabel}
        </button>
      </div>
    </form>
  );
}

function CommentItem({
  c,
  onReply,
  onChanged,
  onDeleted,
  isReply = false,
}: {
  c: Comment;
  onReply?: () => void;
  onChanged: (c: Comment) => void;
  onDeleted: (c: Comment) => void;
  isReply?: boolean;
}) {
  const s = useSession();
  const [editing, setEditing] = useState(false);
  const [reporting, setReporting] = useState(false);
  const authed = s.status === "authenticated";

  const like = async () => {
    if (!authed) return toast("Connectez-vous pour aimer ce commentaire.");
    const next = !c.likedByMe;
    onChanged({ ...c, likedByMe: next, likeCount: Math.max(0, c.likeCount + (next ? 1 : -1)) });
    try {
      await api(`comments/${c.id}/like`, { method: next ? "PUT" : "DELETE", auth: true });
    } catch (e) {
      onChanged(c);
      toast(messageOf(e));
    }
  };
  const remove = async () => {
    if (!window.confirm("Supprimer ce commentaire ?")) return;
    try {
      await api(`comments/${c.id}`, { method: "DELETE", auth: true });
      onDeleted(c);
      toast("Commentaire supprimé");
    } catch (e) {
      toast(messageOf(e));
    }
  };
  const report = async (reason: string) => {
    setReporting(false);
    try {
      await api(`comments/${c.id}/report`, { method: "POST", body: { reason }, auth: true });
      toast("Merci, l'équipe de l'église va regarder ce commentaire.");
    } catch (e) {
      toast(messageOf(e));
    }
  };

  if (c.isDeleted) {
    return <div className={`${styles.item} ${styles.deleted}`}>Commentaire supprimé</div>;
  }
  const name = c.author?.name ?? "Fidèle";
  return (
    <div className={`${styles.item} ${isReply ? styles.reply : ""}`}>
      <Avatar name={name} size={isReply ? 28 : 36} />
      <div className={styles.body}>
        <p className={styles.head}>
          <strong>{name}</strong>
          {c.author ? <Badge badge={c.author.badge} /> : null}
          <span className="faint">
            {formatRelative(c.createdAt)}
            {c.editedAt ? " · modifié" : ""}
          </span>
          {c.isPinned ? (
            <span className={styles.pinned}>
              <Icon name="flag" size={12} /> Épinglé
            </span>
          ) : null}
        </p>
        {editing ? (
          <Composer
            placeholder="Modifier votre commentaire"
            initial={c.body}
            autoFocus
            submitLabel="Enregistrer"
            onCancel={() => setEditing(false)}
            onSubmit={async (body) => {
              try {
                const upd = await api<Comment>(`comments/${c.id}`, { method: "PATCH", body: { body }, auth: true });
                onChanged({ ...c, ...upd });
                setEditing(false);
                return true;
              } catch (e) {
                toast(messageOf(e));
                return false;
              }
            }}
          />
        ) : (
          <p className={styles.text}>{c.body}</p>
        )}
        <div className={styles.actions}>
          <button type="button" className={styles.small} aria-pressed={c.likedByMe} onClick={like}>
            <Icon name="heart" size={15} filled={c.likedByMe} /> {c.likeCount > 0 ? formatCount(c.likeCount) : "J'aime"}
          </button>
          {onReply && authed ? (
            <button type="button" className={styles.small} onClick={onReply}>
              Répondre
            </button>
          ) : null}
          {authed ? (
            <Popover label="Plus d'actions" up={false} button={<Icon name="more" size={18} strokeWidth={3} />}>
              {(close) => (
                <>
                  {c.canEdit ? (
                    <button type="button" className={styles.popItem} onClick={() => (close(), setEditing(true))}>
                      <Icon name="edit" size={16} /> Modifier
                    </button>
                  ) : null}
                  {c.canDelete ? (
                    <button type="button" className={styles.popItem} onClick={() => (close(), void remove())}>
                      <Icon name="trash" size={16} /> Supprimer
                    </button>
                  ) : null}
                  {!c.isMine ? (
                    <button type="button" className={styles.popItem} onClick={() => (close(), setReporting(true))}>
                      <Icon name="flag" size={16} /> Signaler
                    </button>
                  ) : null}
                </>
              )}
            </Popover>
          ) : null}
        </div>
        {reporting ? (
          <div className={styles.report} role="group" aria-label="Motif du signalement">
            <p className={styles.reportTitle}>Pourquoi signaler ce commentaire ?</p>
            {REASONS.map((r) => (
              <button key={r.code} type="button" className="chip" onClick={() => void report(r.code)}>
                {r.label}
              </button>
            ))}
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => setReporting(false)}>
              Annuler
            </button>
          </div>
        ) : null}
      </div>
    </div>
  );
}

function Thread({ c, onChanged, onDeleted }: { c: Comment; onChanged: (c: Comment) => void; onDeleted: (c: Comment) => void }) {
  const [replies, setReplies] = useState<Comment[] | null>(null);
  const [open, setOpen] = useState(false);
  const [replying, setReplying] = useState(false);
  const loadReplies = async () => {
    try {
      const r = await api<Page<Comment>>(`catalog/comments/${c.id}/replies?limit=50`);
      setReplies(r.items);
      setOpen(true);
    } catch (e) {
      toast(messageOf(e));
    }
  };
  const patchReply = (x: Comment) => setReplies((rs) => rs?.map((r) => (r.id === x.id ? x : r)) ?? null);
  return (
    <li className={styles.thread}>
      <CommentItem c={c} onReply={() => setReplying(true)} onChanged={onChanged} onDeleted={onDeleted} />
      {replying ? (
        <div className={styles.replyBox}>
          <Composer
            placeholder={`Répondre à ${c.author?.name ?? "ce commentaire"}`}
            autoFocus
            onCancel={() => setReplying(false)}
            onSubmit={async (body) => {
              try {
                const created = await api<Comment>(`teachings/${c.teachingId}/comments`, {
                  method: "POST",
                  body: { body, parentId: c.id },
                  auth: true,
                });
                setReplies((rs) => [...(rs ?? []), created]);
                setOpen(true);
                setReplying(false);
                onChanged({ ...c, replyCount: c.replyCount + 1 });
                return true;
              } catch (e) {
                toast(messageOf(e));
                return false;
              }
            }}
          />
        </div>
      ) : null}
      {c.replyCount > 0 && !open ? (
        <button type="button" className={styles.more} onClick={loadReplies}>
          Voir {c.replyCount > 1 ? `les ${c.replyCount} réponses` : "la réponse"}
        </button>
      ) : null}
      {open && replies ? (
        <ul className={styles.replies}>
          {replies.map((r) => (
            <li key={r.id}>
              <CommentItem
                c={r}
                isReply
                onChanged={patchReply}
                onDeleted={(x) => setReplies((rs) => rs?.filter((y) => y.id !== x.id) ?? null)}
              />
            </li>
          ))}
        </ul>
      ) : null}
    </li>
  );
}

export function Comments({ teachingId, initial, enabled }: { teachingId: string; initial: CommentsPage | null; enabled: boolean }) {
  const s = useSession();
  const pathname = usePathname();
  const [sort, setSort] = useState<"top" | "recent">("top");
  const [data, setData] = useState<CommentsPage | null>(initial);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(false);

  const load = useCallback(
    async (p: number, srt: "top" | "recent", append: boolean) => {
      setLoading(true);
      try {
        const r = await api<CommentsPage>(`catalog/teachings/${teachingId}/comments?sort=${srt}&page=${p}&limit=20`);
        setData((d) => (append && d ? { ...r, items: [...d.items, ...r.items] } : r));
        setPage(p);
      } catch (e) {
        toast(messageOf(e));
      } finally {
        setLoading(false);
      }
    },
    [teachingId],
  );

  // Données personnalisées (J'aime, droits de modification) une fois connecté
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- rechargement réseau à la connexion
    if (s.status === "authenticated") void load(1, sort, false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [s.status]);

  const patch = (c: Comment) => setData((d) => (d ? { ...d, items: d.items.map((x) => (x.id === c.id ? c : x)) } : d));
  const removed = (c: Comment) =>
    setData((d) =>
      d
        ? {
            ...d,
            total: Math.max(0, d.total - 1),
            items: c.replyCount > 0 ? d.items.map((x) => (x.id === c.id ? { ...x, isDeleted: true } : x)) : d.items.filter((x) => x.id !== c.id),
          }
        : d,
    );

  const isEnabled = data?.commentsEnabled ?? enabled;
  const total = data?.total ?? 0;
  return (
    <section className={styles.wrap} aria-labelledby="commentaires" id="commentaires-section">
      <div className={styles.top}>
        <h2 id="commentaires" className="section-title">
          Commentaires {total > 0 ? <span className="faint">· {formatCount(total)}</span> : null}
        </h2>
        <div className={styles.sort} role="tablist" aria-label="Trier les commentaires">
          {(["top", "recent"] as const).map((k) => (
            <button
              key={k}
              type="button"
              role="tab"
              aria-selected={sort === k}
              className="chip"
              onClick={() => {
                setSort(k);
                void load(1, k, false);
              }}
            >
              {k === "top" ? "Top" : "Récents"}
            </button>
          ))}
        </div>
      </div>
      {!isEnabled ? (
        <p className="muted">Les commentaires sont désactivés pour ce message.</p>
      ) : s.status === "authenticated" ? (
        <Composer
          placeholder="Ajouter un commentaire…"
          onSubmit={async (body) => {
            try {
              const created = await api<Comment>(`teachings/${teachingId}/comments`, { method: "POST", body: { body }, auth: true });
              setData((d) => (d ? { ...d, total: d.total + 1, items: [created, ...d.items] } : { items: [created], total: 1, page: 1, limit: 20 }));
              return true;
            } catch (e) {
              toast(messageOf(e));
              return false;
            }
          }}
        />
      ) : s.status === "guest" ? (
        <p className={styles.login}>
          <Link href={`/connexion?next=${encodeURIComponent(pathname)}`} className="btn btn-soft btn-sm">
            Se connecter pour commenter
          </Link>
        </p>
      ) : null}
      {data && data.items.length > 0 ? (
        <ul className={styles.list}>
          {data.items.map((c) => (
            <Thread key={c.id} c={c} onChanged={patch} onDeleted={removed} />
          ))}
        </ul>
      ) : isEnabled ? (
        <p className="muted">Soyez le premier à partager ce que ce message vous a apporté.</p>
      ) : null}
      {data && data.items.length < data.total ? (
        <button type="button" className="btn btn-soft btn-sm" disabled={loading} onClick={() => void load(page + 1, sort, true)}>
          Afficher plus de commentaires
        </button>
      ) : null}
    </section>
  );
}
