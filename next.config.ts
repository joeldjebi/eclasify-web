import type { NextConfig } from "next";
import path from "node:path";
import createNextIntlPlugin from "next-intl/plugin";

/** next-intl : langue lue dans le cookie NEXT_LOCALE ou Accept-Language (sans préfixe d'adresse). */
const withNextIntl = createNextIntlPlugin("./src/i18n/request.ts");

/**
 * Site public Eclesify (fidèles).
 * - `output: "standalone"` : serveur Node autonome pour le service systemd du serveur cPanel.
 * - Modèle de cache « classique » (fetch + revalidate) : les pages publiques sont rendues
 *   côté serveur et gardées quelques minutes ; les données personnelles passent par le BFF.
 */
const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Permissions-Policy", value: "camera=(self), microphone=(self), geolocation=(), payment=()" },
  { key: "Strict-Transport-Security", value: "max-age=31536000; includeSubDomains" },
];

const nextConfig: NextConfig = {
  output: "standalone",
  // Racine explicite (un package-lock.json existe plus haut sur le poste de développement)
  turbopack: { root: path.resolve(__dirname) },
  outputFileTracingRoot: path.resolve(__dirname),
  poweredByHeader: false,
  reactStrictMode: true,
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
};

export default withNextIntl(nextConfig);
