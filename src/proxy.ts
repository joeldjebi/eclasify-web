import { NextResponse, type NextRequest } from "next/server";
import { resolveVisitSeed, VISIT_COOKIE, VISIT_HEADER, VISIT_MAX_AGE_S } from "@/lib/visit-seed";

/**
 * Graine de visite pour l'ordre aléatoire des messages (voir lib/visit-seed.ts). S'exécute sur les
 * pages de découverte seulement : la graine est transmise au rendu serveur par un en-tête de
 * requête, et le cookie (session glissante de 30 min) est renouvelé à chaque page ouverte.
 */
export function proxy(request: NextRequest) {
  const { seed } = resolveVisitSeed(request.cookies.get(VISIT_COOKIE)?.value);
  const headers = new Headers(request.headers);
  headers.set(VISIT_HEADER, seed);
  const response = NextResponse.next({ request: { headers } });
  response.cookies.set(VISIT_COOKIE, seed, {
    maxAge: VISIT_MAX_AGE_S,
    path: "/",
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    // Lisible par le navigateur : il la joint aux appels du relais (/api/proxy) pour l'ordre des listes
    httpOnly: false,
  });
  return response;
}

export const config = {
  matcher: ["/accueil", "/explorer", "/pasteurs", "/courts", "/theme/:path*", "/format/:path*", "/e/:path*", "/p/:path*"],
};
