/* eslint-disable @next/next/no-img-element -- les pochettes sont des liens signés (Wasabi, 6 h) déjà
   redimensionnés par l'API (carré / 16:9) : l'optimiseur de Next n'apporterait rien et
   multiplierait les entrées de cache. Chargement paresseux natif. */
import styles from "./Cover.module.css";

/** Teintes des pochettes générées : les mêmes que l'app (AppColors.covers / coverEnds). */
const COVERS: [string, string][] = [
  ["#2563EB", "#1E3A8A"],
  ["#0E9384", "#125D56"],
  ["#7A5AF8", "#4A1FB8"],
  ["#444CE7", "#2D3282"],
  ["#0086C9", "#065986"],
  ["#475467", "#1D2939"],
  ["#079455", "#074D31"],
  ["#DD2590", "#9E165F"],
];

/** Dégradé stable dérivé d'un texte (titre, nom), comme les pochettes générées de l'app. */
export function coverGradient(seed: string): string {
  const i = [...seed].reduce((a, c) => a + c.charCodeAt(0), 0) % COVERS.length;
  const [from, to] = COVERS[i];
  return `linear-gradient(135deg, ${from}, ${to})`;
}

export function Cover({
  src,
  title,
  ratio = "square",
  priority = false,
  sizes,
  className,
  rounded = true,
}: {
  src?: string | null;
  title: string;
  ratio?: "square" | "wide";
  priority?: boolean;
  sizes?: string;
  className?: string;
  rounded?: boolean;
}) {
  const cls = [styles.cover, ratio === "wide" ? styles.wide : styles.square, rounded ? styles.rounded : "", className ?? ""].join(" ");
  if (src) {
    return (
      <div className={cls}>
        <img
          src={src}
          alt=""
          loading={priority ? "eager" : "lazy"}
          decoding="async"
          fetchPriority={priority ? "high" : "auto"}
          sizes={sizes}
          width={ratio === "wide" ? 640 : 512}
          height={ratio === "wide" ? 360 : 512}
        />
      </div>
    );
  }
  return (
    <div className={`${cls} ${styles.generated}`} style={{ background: coverGradient(title) }} aria-hidden="true">
      <span className={styles.genDisc} />
      <span className={styles.genBrand}>Eclesify</span>
      <span className={styles.genTitle}>{title}</span>
    </div>
  );
}

export function Avatar({ src, name, size = 40 }: { src?: string | null; name: string; size?: number }) {
  const ini = name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p.charAt(0).toUpperCase())
    .join("") || "E";
  return (
    <span className={styles.avatar} style={{ width: size, height: size, fontSize: Math.round(size * 0.38), background: src ? undefined : coverGradient(name) }}>
      {src ? <img src={src} alt="" loading="lazy" decoding="async" width={size} height={size} /> : <span aria-hidden="true">{ini}</span>}
    </span>
  );
}
