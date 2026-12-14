# Eclesify — site public des fidèles (eclasify-web)

Landing page + application web d'écoute (front.3virgules.online) : accueil, explorer, tendances,
recherche, pages prédication / pasteur / église / série / thème, bibliothèque, profil, connexion
par SMS, semence (démonstration en attendant FineoPay). Interface en français, direction visuelle
« A — Blanc épuré » (blanc, gris froids, bleu d'action `#2563EB`), accueil façon YouTube, clair/sombre.

## Pile

- **Next.js 16 (App Router, React 19, TypeScript strict)** : pages publiques rendues côté serveur
  et mises en cache quelques minutes (SEO, aperçus WhatsApp/Facebook), lecteur persistant côté client.
- **CSS Modules + variables CSS** (aucune bibliothèque d'interface), icônes SVG en ligne.
- **BFF** dans les route handlers (`src/app/api/**`) : session par cookie httpOnly, relais vers l'API.
- **Vitest** + Testing Library pour les tests.

## Développement

```bash
cp .env.example .env.local      # facultatif : valeurs par défaut = API de production
npm install
npm run dev                     # http://localhost:3002
npm test                        # tests unitaires et de composants
npm run lint && npm run typecheck
npm run build                   # sortie autonome dans .next/standalone
```

## Structure

```
src/app/(site)/        landing, CGU, confidentialité (en-tête + pied de page)
src/app/(app)/         application web (barre latérale, barre du haut, lecteur, onglets mobiles)
src/app/api/auth/*     BFF : otp/request, otp/verify, refresh, logout (cookie httpOnly)
src/app/api/proxy/*    relais navigateur → API (liste blanche, IP transmise, contrôle d'origine)
src/components/        cartes, étagères, lecteur, commentaires, semence, profil…
src/lib/               types API, formats, messages d'erreur rassurants, règles de lecture,
                       client de session (jeton en mémoire), lecteur global, stockage local
deploy/                service systemd, relais Apache, modèle de .env, script de déploiement
```

Déploiement : voir [deploy/README.md](deploy/README.md).
