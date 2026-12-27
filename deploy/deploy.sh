#!/bin/sh
# Copie le site sur le serveur web.
# Usage : DEPLOY_HOST=utilisateur@serveur [DEPLOY_DIR=/var/www/amway] sh deploy/deploy.sh
set -e
: "${DEPLOY_HOST:?Définir DEPLOY_HOST (ex. utilisateur@serveur)}"
DEPLOY_DIR="${DEPLOY_DIR:-/var/www/amway}"
cd "$(dirname "$0")/.."
py scripts/check_data.py 2>/dev/null || python3 scripts/check_data.py
tar cf - index.html manifest.json sw.js favicon.svg icones css js data api admin | ssh "$DEPLOY_HOST" "sudo mkdir -p '$DEPLOY_DIR' && sudo tar xf - -C '$DEPLOY_DIR' --no-same-owner && sudo find '$DEPLOY_DIR' -type d -exec chmod 755 {} + && sudo find '$DEPLOY_DIR' -type f -exec chmod 644 {} + && sudo mkdir -p /var/lib/amway && sudo chown www-data:www-data /var/lib/amway && sudo chmod 750 /var/lib/amway"
echo "Déployé dans $DEPLOY_DIR sur $DEPLOY_HOST"
