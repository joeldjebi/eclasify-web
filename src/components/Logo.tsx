/* eslint-disable @next/next/no-img-element -- logos SVG statiques (brand/), pas d'optimisation utile */
import Link from "next/link";

/** Symbole Eclesify (livre + pages-ondes), version claire ou sombre selon le thème. */
export function LogoMark({ size = 30 }: { size?: number }) {
  const w = Math.round(size * (92 / 70.27));
  return (
    <span className="brand-swap" style={{ width: w, height: size }} aria-hidden="true">
      <img className="brand-light" src="/brand/eclesify-symbole-couleur-fond-clair.svg" alt="" width={w} height={size} />
      <img className="brand-dark" src="/brand/eclesify-symbole-couleur-fond-sombre.svg" alt="" width={w} height={size} />
    </span>
  );
}

/** Lockup horizontal (symbole + logotype), version fond clair ou fond sombre selon le thème. */
export function Logo({ href = "/", height = 32 }: { href?: string; height?: number }) {
  const w = Math.round(height * (467.44 / 110.25));
  return (
    <Link href={href} aria-label="Eclesify, accueil" className="brand-swap" style={{ width: w, height }}>
      <img className="brand-light" src="/brand/eclesify-horizontal-fond-clair.svg" alt="" width={w} height={height} />
      <img className="brand-dark" src="/brand/eclesify-horizontal-fond-sombre.svg" alt="" width={w} height={height} />
    </Link>
  );
}

/** Logotype seul (pied de page). */
export function Logotype({ height = 24 }: { height?: number }) {
  const w = Math.round(height * (320.5 / 101));
  return (
    <span className="brand-swap" style={{ width: w, height }} role="img" aria-label="Eclesify">
      <img className="brand-light" src="/brand/eclesify-logotype-anthracite.svg" alt="" width={w} height={height} />
      <img className="brand-dark" src="/brand/eclesify-logotype-ivoire.svg" alt="" width={w} height={height} />
    </span>
  );
}
