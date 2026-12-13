#!/usr/bin/env bash
# Mise à jour du site public Eclesify (front.3virgules.online).
# À lancer en root :  bash /home/eclesify/app/web/deploy/scripts/deploy.sh
# La compilation tourne avec l'utilisateur « eclesify » dans un nouveau dossier de version ;
# le lien /home/eclesify/app/web-current est basculé puis le service redémarré (coupure de ~1 s).
set -euo pipefail

ROOT=/home/eclesify/app
SRC="$ROOT/web"
RELEASES="$ROOT/web-releases"
CURRENT="$ROOT/web-current"
KEEP=3

if [ "$(id -un)" != "eclesify" ]; then
  sudo -u eclesify -H bash "$0" "$@"
  echo "▶ Redémarrage du service"
  systemctl restart eclesify-web
  sleep 2
  systemctl --no-pager --lines=5 status eclesify-web || true
  curl -fsS -o /dev/null -w "✔ Site local : HTTP %{http_code}\n" http://127.0.0.1:3601/robots.txt || echo "⚠ Le site ne répond pas encore : journalctl -u eclesify-web -n 50"
  exit 0
fi

export PATH="$ROOT/node/bin:$PATH"
export NEXT_TELEMETRY_DISABLED=1
cd "$SRC"

echo "▶ Site : récupération du code"
git pull --ff-only

if [ ! -f .env ]; then
  echo "✖ $SRC/.env manquant : cp deploy/env/web.env.production.example .env puis l'ajuster" >&2
  exit 1
fi
# Variables NEXT_PUBLIC_* lues à la compilation
set -a; . ./.env; set +a

echo "▶ Site : dépendances"
npm ci --no-audit --no-fund

echo "▶ Site : vérifications (types, tests)"
npm run typecheck
npm test

echo "▶ Site : compilation"
npm run build

STAMP=$(date +%Y%m%d-%H%M%S)
DEST="$RELEASES/$STAMP"
mkdir -p "$DEST"
# Serveur autonome + fichiers statiques + dossier public
cp -a .next/standalone/. "$DEST/"
mkdir -p "$DEST/.next"
cp -a .next/static "$DEST/.next/static"
cp -a public "$DEST/public"

ln -sfn "$DEST" "$CURRENT.tmp"
mv -Tf "$CURRENT.tmp" "$CURRENT"
echo "✔ Version $STAMP prête ($CURRENT)"

# Ménage : on garde les $KEEP dernières versions
ls -1dt "$RELEASES"/*/ 2>/dev/null | tail -n +$((KEEP + 1)) | xargs -r rm -rf
