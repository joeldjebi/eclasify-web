/* eslint-disable @next/next/no-img-element -- logos SVG statiques (brand/), pas d'optimisation utile */
import Link from "next/link";

/** Symbole Eclesify monochrome : noir sur fond clair, blanc sur fond sombre. */
export function LogoMark({ size = 30 }: { size?: number }) {
  const w = Math.round(size * (92 / 70.27));
  return (
    <span className="brand-swap" style={{ width: w, height: size }} aria-hidden="true">
      <img className="brand-light" src="/brand/eclesify-symbole-noir.svg" alt="" width={w} height={size} />
      <img className="brand-dark" src="/brand/eclesify-symbole-blanc.svg" alt="" width={w} height={size} />
    </span>
  );
}

/** Lockup horizontal monochrome (symbole + logotype) : noir en clair, blanc en sombre. */
export function LogoImage({ height = 24 }: { height?: number }) {
  const w = Math.round(height * (467.44 / 110.25));
  return (
    <span className="brand-swap" style={{ width: w, height }} aria-hidden="true">
      <img className="brand-light" src="/brand/eclesify-horizontal-noir.svg" alt="" width={w} height={height} />
      <img className="brand-dark" src="/brand/eclesify-horizontal-blanc.svg" alt="" width={w} height={height} />
    </span>
  );
}

/** Lockup horizontal cliquable. */
export function Logo({ href = "/", height = 28 }: { href?: string; height?: number }) {
  return (
    <Link href={href} aria-label="Eclesify, accueil" style={{ display: "inline-flex" }}>
      <LogoImage height={height} />
    </Link>
  );
}

/** Logo seul (pied de page). */
export function Logotype({ height = 24 }: { height?: number }) {
  return (
    <span role="img" aria-label="Eclesify" style={{ display: "inline-flex" }}>
      <LogoImage height={height} />
    </span>
  );
}
