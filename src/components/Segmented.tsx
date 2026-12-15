"use client";

export interface Segment {
  key: string;
  label: string;
}

/**
 * Contrôle segmenté façon iOS / macOS (Tout · Audio · Vidéo) : boutons à bascule regroupés,
 * le segment actif sur un « curseur » clair. Remplace la rangée de filtres pleine largeur.
 */
export function Segmented({ segments, active, onChange, label }: { segments: Segment[]; active: string; onChange: (key: string) => void; label: string }) {
  return (
    <div className="segmented" role="group" aria-label={label}>
      {segments.map((s) => (
        <button key={s.key} type="button" className="segment" aria-pressed={s.key === active} onClick={() => onChange(s.key)}>
          {s.label}
        </button>
      ))}
    </div>
  );
}
