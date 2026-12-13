export default function Loading() {
  return (
    <div className="page" aria-busy="true" aria-live="polite">
      <span className="sr-only">Chargement…</span>
      <div style={{ height: 36, width: "40%", borderRadius: 10, background: "var(--fill)" }} />
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(170px, 1fr))", gap: 16, marginTop: 28 }}>
        {Array.from({ length: 6 }).map((_, i) => (
          <div key={i} style={{ aspectRatio: "1", borderRadius: 12, background: "var(--fill)" }} />
        ))}
      </div>
    </div>
  );
}
