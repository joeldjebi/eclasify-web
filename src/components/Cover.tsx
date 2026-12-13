/* eslint-disable @next/next/no-img-element -- les pochettes sont des liens signés (Wasabi, 6 h) déjà
   redimensionnés par l'API (carré / 16:9) : l'optimiseur de Next n'apporterait rien et
   multiplierait les entrées de cache. Chargement paresseux natif. */
import styles from "./Cover.module.css";

/** Teinte stable dérivée du titre, pour les pochettes générées. */
function hue(seed: string) {
  let h = 0;
  for (let i = 0; i < seed.length; i++) h = (h * 31 + seed.charCodeAt(i)) % 360;
  return h;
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
  const h = hue(title);
  return (
    <div
      className={`${cls} ${styles.generated}`}
      style={{ background: `linear-gradient(140deg, hsl(${h} 32% 26%), hsl(${(h + 40) % 360} 38% 14%))` }}
      aria-hidden="true"
    >
      <span className={styles.genTitle}>{title}</span>
      <span className={styles.genBrand}>Eclesify</span>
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
    <span className={styles.avatar} style={{ width: size, height: size, fontSize: Math.round(size * 0.38) }}>
      {src ? <img src={src} alt="" loading="lazy" decoding="async" width={size} height={size} /> : <span aria-hidden="true">{ini}</span>}
    </span>
  );
}
