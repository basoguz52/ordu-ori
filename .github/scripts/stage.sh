#!/usr/bin/env bash
# Sunucuya gidecek dosyaları iki klasörde toplar (FTP hesaplarının kök klasörleriyle birebir):
#   _deploy/web → public_html   (deploy-web hesabı)
#   _deploy/api → backend       (deploy-api hesabı; src, public/index.php, vendor, database/migrations)
#
# Yalnızca burada olan dosyalar yüklenir/güncellenir. Sunucudaki diğer her şey (.env, uploads/,
# docs/, api/, favicon.ico, .htaccess, .well-known/, private_uploads/) bu iş akışının dışında kalır.
#
# Önkoşul: tof-ui build alınmış (tof-ui/dist) ve backend/vendor `--no-dev` ile kurulmuş olmalı.
set -euo pipefail

out="${1:-_deploy}"
rm -rf "$out"
mkdir -p "$out/web" "$out/api/public"

# --- Frontend → public_html ---
test -f tof-ui/dist/index.html || { echo "::error::tof-ui/dist yok — önce build alın."; exit 1; }
cp tof-ui/dist/index.html "$out/web/"
cp -r tof-ui/dist/assets "$out/web/assets"
# Hash'li dosyalar asla değişmez: tarayıcı 1 yıl önbellekte tutsun (index.html zaten önbelleksiz).
cat > "$out/web/assets/.htaccess" <<'HT'
<IfModule mod_headers.c>
  Header set Cache-Control "public, max-age=31536000, immutable"
</IfModule>
HT

# --- Backend → backend/ ---
test -f backend/vendor/autoload.php || { echo "::error::backend/vendor yok — önce composer install."; exit 1; }
if [[ -d backend/vendor/phpunit ]]; then
  echo "::error::vendor/ içinde PHPUnit var — 'composer install --no-dev' ile kurulmalı."; exit 1
fi
cp -r backend/src "$out/api/src"
cp backend/public/index.php "$out/api/public/index.php"
cp -r backend/vendor "$out/api/vendor"
# Migration dosyaları: sunucudaki çalıştırıcı (/api/system/migrations) yalnızca bunları uygular.
mkdir -p "$out/api/database/migrations"
cp backend/database/migrations/[0-9][0-9][0-9]_*.sql "$out/api/database/migrations/"

echo "web: $(find "$out/web" -type f | wc -l) dosya, api: $(find "$out/api" -type f | wc -l) dosya"
