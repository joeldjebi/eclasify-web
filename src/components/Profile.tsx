"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { fullName } from "@/lib/format";
import { ApiError, messageOf } from "@/lib/errors";
import { useMounted, useSession } from "@/lib/client/hooks";
import { api, logout, setMe } from "@/lib/client/session";
import { getThemePref, type ThemePref } from "@/lib/client/storage";
import { toast } from "@/lib/client/toast";
import type { Me } from "@/lib/types";
import { Avatar } from "./Cover";
import { EmptyState } from "./EmptyState";
import { Icon } from "./Icon";
import { applyTheme } from "./ThemeToggle";
import styles from "./Profile.module.css";

const REASONS: [string, string][] = [
  ["", "Je préfère ne pas le dire"],
  ["NOT_USEFUL", "L'application ne m'est pas utile"],
  ["PRIVACY", "Je m'inquiète pour mes données"],
  ["TOO_MANY_NOTIFICATIONS", "Trop de notifications"],
  ["OTHER_ACCOUNT", "J'ai un autre compte"],
  ["TECHNICAL_ISSUES", "Des soucis techniques"],
  ["OTHER", "Autre raison"],
];

function Appearance() {
  const mounted = useMounted();
  const [pref, setPref] = useState<ThemePref>(() => (typeof window === "undefined" ? "system" : getThemePref()));
  const opts: [ThemePref, string][] = [
    ["system", "Automatique"],
    ["light", "Clair"],
    ["dark", "Sombre"],
  ];
  return (
    <section className={styles.card} aria-labelledby="apparence">
      <h2 id="apparence" className={styles.cardTitle}>
        Apparence
      </h2>
      <div className={`segmented ${styles.segment}`} role="radiogroup" aria-label="Apparence">
        {opts.map(([v, l]) => (
          <button
            key={v}
            type="button"
            role="radio"
            aria-checked={mounted && pref === v}
            className="chip"
            onClick={() => {
              setPref(v);
              applyTheme(v);
            }}
          >
            {l}
          </button>
        ))}
      </div>
      <p className="faint" style={{ fontSize: 13 }}>
        « Automatique » suit le réglage de votre appareil.
      </p>
    </section>
  );
}

function Identity({ me }: { me: Me }) {
  const [first, setFirst] = useState(me.firstName ?? "");
  const [last, setLast] = useState(me.lastName ?? "");
  const [busy, setBusy] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const name = fullName(me) ?? "Fidèle";

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      const body: Record<string, string> = {};
      if (first.trim()) body.firstName = first.trim();
      if (last.trim()) body.lastName = last.trim();
      const upd = await api<Me>("auth/me", { method: "PATCH", body, auth: true });
      setMe(upd);
      toast("Profil enregistré");
    } catch (err) {
      toast(messageOf(err));
    } finally {
      setBusy(false);
    }
  };
  const upload = async (file: File) => {
    if (file.size > 5 * 1024 * 1024) return toast("Choisissez une photo de moins de 5 Mo.");
    if (!/^image\/(jpeg|png|webp)$/.test(file.type)) return toast("Choisissez une photo JPEG, PNG ou WebP.");
    const fd = new FormData();
    fd.append("file", file);
    setBusy(true);
    try {
      const upd = await api<Me>("auth/me/avatar", { method: "POST", body: fd, auth: true });
      setMe(upd);
      toast("Photo mise à jour");
    } catch (err) {
      toast(messageOf(err));
    } finally {
      setBusy(false);
    }
  };
  const removePhoto = async () => {
    setBusy(true);
    try {
      const upd = await api<Me>("auth/me/avatar", { method: "DELETE", auth: true });
      setMe(upd);
      toast("Photo retirée");
    } catch (err) {
      toast(messageOf(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className={styles.card} aria-labelledby="compte">
      <div className={styles.identity}>
        <Avatar src={me.avatarUrl} name={name} size={88} />
        <div className={styles.identityBody}>
          <h1 id="compte" className={styles.name}>
            {name}
          </h1>
          <p className="muted">{me.phone ?? me.email}</p>
          <div className={styles.row}>
            <button type="button" className="btn btn-soft btn-sm" onClick={() => fileRef.current?.click()} disabled={busy}>
              <Icon name="camera" size={16} /> {me.avatarUrl ? "Changer la photo" : "Ajouter une photo"}
            </button>
            {me.avatarUrl ? (
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => void removePhoto()} disabled={busy}>
                Retirer
              </button>
            ) : null}
            <input
              ref={fileRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              hidden
              onChange={(e) => {
                const f = e.target.files?.[0];
                e.target.value = "";
                if (f) void upload(f);
              }}
            />
          </div>
        </div>
      </div>
      <form className={styles.form} onSubmit={save}>
        <label>
          <span className={styles.label}>Prénom</span>
          <input className="input" value={first} onChange={(e) => setFirst(e.target.value)} maxLength={80} autoComplete="given-name" />
        </label>
        <label>
          <span className={styles.label}>Nom</span>
          <input className="input" value={last} onChange={(e) => setLast(e.target.value)} maxLength={80} autoComplete="family-name" />
        </label>
        <button type="submit" className="btn btn-primary" disabled={busy}>
          Enregistrer
        </button>
      </form>
    </section>
  );
}

function DeleteAccount() {
  const router = useRouter();
  const [step, setStep] = useState<"idle" | "confirm" | "code">("idle");
  const [method, setMethod] = useState<"code" | "password">("code");
  const [secret, setSecret] = useState("");
  const [reason, setReason] = useState("");
  const [graceDays, setGraceDays] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<string | null>(null);

  const start = async () => {
    setBusy(true);
    setNote(null);
    try {
      const r = await api<{ method: "code" | "password"; graceDays?: number }>("auth/me/deletion/request", { method: "POST", auth: true });
      setMethod(r.method);
      setGraceDays(r.graceDays ?? null);
      setStep("code");
    } catch (err) {
      if (err instanceof ApiError && err.code === "SOLE_ORG_ADMIN") {
        setNote("Vous êtes le seul administrateur d'une église : nommez d'abord un autre administrateur depuis l'espace Pro.");
      } else setNote(messageOf(err));
    } finally {
      setBusy(false);
    }
  };
  const confirm = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setNote(null);
    try {
      await api("auth/me", {
        method: "DELETE",
        body: { ...(method === "code" ? { code: secret } : { password: secret }), ...(reason ? { reason } : {}) },
        auth: true,
      });
      await logout();
      toast("Votre compte sera supprimé. Reconnectez-vous d'ici là pour annuler.");
      router.replace("/accueil");
    } catch (err) {
      setNote(err instanceof ApiError && (err.status === 401 || err.status === 400) ? "Ce code ne correspond pas ou a expiré. Vérifiez-le et réessayez." : messageOf(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className={styles.card} aria-labelledby="suppression">
      <h2 id="suppression" className={styles.cardTitle}>
        Supprimer mon compte
      </h2>
      {step === "idle" ? (
        <>
          <p className="muted">Vos favoris, abonnements et historique seront effacés. Vous pourrez changer d&apos;avis pendant 30 jours en vous reconnectant.</p>
          <button type="button" className="btn btn-soft btn-sm" onClick={() => setStep("confirm")}>
            Continuer
          </button>
        </>
      ) : step === "confirm" ? (
        <>
          <label>
            <span className={styles.label}>Pourquoi partez-vous ? (facultatif)</span>
            <select className="input" value={reason} onChange={(e) => setReason(e.target.value)}>
              {REASONS.map(([v, l]) => (
                <option key={v} value={v}>
                  {l}
                </option>
              ))}
            </select>
          </label>
          <div className={styles.row}>
            <button type="button" className="btn btn-soft btn-sm" onClick={() => void start()} disabled={busy}>
              Recevoir un code de confirmation
            </button>
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => setStep("idle")}>
              Annuler
            </button>
          </div>
        </>
      ) : (
        <form className={styles.form} onSubmit={confirm}>
          <label>
            <span className={styles.label}>{method === "code" ? "Code reçu par SMS" : "Votre mot de passe"}</span>
            <input
              className="input"
              type={method === "code" ? "text" : "password"}
              inputMode={method === "code" ? "numeric" : undefined}
              autoComplete={method === "code" ? "one-time-code" : "current-password"}
              value={secret}
              onChange={(e) => setSecret(method === "code" ? e.target.value.replace(/\D/g, "").slice(0, 6) : e.target.value)}
            />
          </label>
          <p className="faint" style={{ fontSize: 13 }}>
            La suppression aura lieu dans {graceDays ?? 30} jours ; vous serez déconnecté de tous vos appareils.
          </p>
          <div className={styles.row}>
            <button type="submit" className="btn btn-soft btn-sm" disabled={busy || secret.length < 4}>
              Confirmer la suppression
            </button>
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => setStep("idle")}>
              Annuler
            </button>
          </div>
        </form>
      )}
      {note ? <p className="notice">{note}</p> : null}
    </section>
  );
}

export function Profile() {
  const s = useSession();
  const router = useRouter();
  if (s.status === "unknown") return <div className="page" aria-busy="true" />;
  if (s.status === "guest" || !s.me) {
    return (
      <div className="page">
        <EmptyState icon="user" title="Votre profil">
          <p>Connectez-vous pour personnaliser votre profil et retrouver vos favoris partout.</p>
          <Link href="/connexion?next=/profil" className="btn btn-primary">
            Se connecter
          </Link>
        </EmptyState>
        <div className={styles.wrap}>
          <Appearance />
        </div>
      </div>
    );
  }
  return (
    <div className="page">
      <div className={styles.wrap}>
        <Identity me={s.me} />
        <Appearance />
        <section className={styles.card}>
          <Link href="/bibliotheque?onglet=semences" className={styles.linkRow}>
            <Icon name="seed" /> Mes semences <Icon name="chevronRight" size={18} />
          </Link>
          <button
            type="button"
            className={styles.linkRow}
            onClick={async () => {
              await logout();
              toast("Vous êtes déconnecté. À bientôt !");
              router.replace("/accueil");
            }}
          >
            <Icon name="logout" /> Se déconnecter <Icon name="chevronRight" size={18} />
          </button>
        </section>
        <DeleteAccount />
      </div>
    </div>
  );
}
