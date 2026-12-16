# Déploiement du site public Eclesify (eclesify.com)

Même serveur cPanel/WHM et même compte `eclesify` que l'API (voir `eclasify-back/deploy/README.md`).
Toutes les commandes se lancent **en root**, dans l'ordre. Aucun secret : le `.env` du site ne contient
que des adresses publiques.

| Élément | Choix |
|---|---|
| Code | `/home/eclesify/app/web` (clone de `https://github.com/joeldjebi/eclasify-web.git`, branche `main`) |
| Versions compilées | `/home/eclesify/app/web-releases/<date>` ; la version en service est le lien `/home/eclesify/app/web-current` |
| Service | systemd `eclesify-web`, Node 22 local, écoute **uniquement** `127.0.0.1:3601` |
| Relais | « include » Apache cPanel sur `eclesify.com` (std + ssl), `/.well-known` laissé à Apache (AutoSSL) |
| Configuration | `/home/eclesify/app/web/.env` (modèle : `deploy/env/web.env.production.example`) |

## Prérequis côté API (une fois)

Dans `/home/eclesify/app/api/.env` :

```bash
# Le site appelle l'API surtout depuis son serveur (BFF) ; ces origines servent aux appels directs éventuels
# (anciennes origines 3virgules.online à garder pendant la transition : voir MIGRATION-ECLESIFY-COM.md de l'API)
CORS_ORIGINS=https://eclesify.com,https://pro.eclesify.com,https://sa.eclesify.com,https://front.3virgules.online,https://pro.3virgules.online,https://sa.3virgules.online
TRUST_PROXY=1
```

puis `systemctl restart eclesify-api`.

## 1. Récupérer le code

```bash
sudo -u eclesify -H git clone https://github.com/joeldjebi/eclasify-web.git /home/eclesify/app/web
# (dépôt privé : même méthode d'accès que pour l'API — clé de déploiement ou jeton)
```

## 2. Configuration

```bash
cd /home/eclesify/app/web
sudo -u eclesify cp deploy/env/web.env.production.example .env
sudo -u eclesify nano .env        # liens des stores si disponibles ; le reste est prêt
chmod 640 .env
```

## 3. Première compilation

```bash
sudo -u eclesify mkdir -p /home/eclesify/app/web-releases
# Le script compile (utilisateur eclesify) puis redémarre le service : la première fois, le service
# n'existe pas encore, l'erreur de redémarrage est normale (étape 4).
bash /home/eclesify/app/web/deploy/scripts/deploy.sh || true
ls -l /home/eclesify/app/web-current
```

## 4. Service systemd

```bash
cp /home/eclesify/app/web/deploy/systemd/eclesify-web.service /etc/systemd/system/
systemctl daemon-reload
systemctl enable --now eclesify-web
systemctl status eclesify-web
curl -I http://127.0.0.1:3601/
```

## 5. Relais Apache (remplace la page d'attente de public_html)

```bash
for v in std ssl; do
  mkdir -p /etc/apache2/conf.d/userdata/$v/2_4/eclesify/eclesify.com
  cp /home/eclesify/app/web/deploy/apache/web-proxy.conf \
     /etc/apache2/conf.d/userdata/$v/2_4/eclesify/eclesify.com/eclesify-web-proxy.conf
done
/scripts/rebuildhttpdconf
apachectl -t && /scripts/restartsrv_httpd
curl -I https://eclesify.com/
```

`mod_proxy` et `mod_headers` sont déjà utilisés par le relais de l'API. Le fichier
`public_html/index.html` (page d'attente) n'est plus servi : on peut le laisser, il ne gêne pas.
`/.well-known` reste servi par Apache : le renouvellement AutoSSL continue de fonctionner
(`/usr/local/cpanel/bin/autossl_check --user=eclesify`).

## Mises à jour

```bash
bash /home/eclesify/app/web/deploy/scripts/deploy.sh
```

Le script : `git pull`, `npm ci`, vérification des types et tests, `next build`, copie de la version
autonome dans `web-releases/<date>`, bascule du lien `web-current`, redémarrage, contrôle HTTP local.
Les 3 dernières versions sont conservées.

## Retour à la version précédente

```bash
ls -1t /home/eclesify/app/web-releases
ln -sfn /home/eclesify/app/web-releases/<version> /home/eclesify/app/web-current
systemctl restart eclesify-web
```

## Commandes utiles

| Besoin | Commande |
|---|---|
| État | `systemctl status eclesify-web` |
| Journaux | `journalctl -u eclesify-web -f` |
| Redémarrer | `systemctl restart eclesify-web` |
| Vider le cache des pages (ISR) | `rm -rf /home/eclesify/app/web-current/.next/cache && systemctl restart eclesify-web` |
| Vérifier le relais | `curl -sI https://eclesify.com/ | head -5` |
