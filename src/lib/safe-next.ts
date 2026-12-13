/** Adresse de retour après connexion : chemin interne uniquement (pas de redirection ouverte). */
export function safeNext(next: string | null | undefined, fallback = "/accueil"): string {
  if (!next || typeof next !== "string") return fallback;
  if (!next.startsWith("/") || next.startsWith("//") || next.startsWith("/\\")) return fallback;
  if (next.startsWith("/connexion") || next.startsWith("/api/")) return fallback;
  return next;
}
