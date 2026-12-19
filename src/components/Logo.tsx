/* eslint-disable @next/next/no-img-element -- logos PNG statiques (brand/), déjà à la bonne taille */
import Link from "next/link";

/** Symbole Eclesify en couleur (contour blanc : lisible sur fond clair comme sombre). */
export function LogoMark({ size = 30 }: { size?: number }) {
  const w = Math.round(size * (482 / 512));
  return (
    <span className="brand-swap" style={{ width: w, height: size }} aria-hidden="true">
      <img src="/brand/eclesify-symbole.png" alt="" width={w} height={size} />
    </span>
  );
}

/** Lockup horizontal compact (symbole + nom en Inter, encre de la charte) : nom foncé en clair, clair en sombre. */
export function LogoImage({ height = 24 }: { height?: number }) {
  const w = Math.round(height * (579 / 192));
  return (
    <span className="brand-swap" style={{ width: w, height }} aria-hidden="true">
      <img className="brand-light" src="/brand/eclesify-horizontal-clair.png" alt="" width={w} height={height} />
      <img className="brand-dark" src="/brand/eclesify-horizontal-sombre.png" alt="" width={w} height={height} />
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
