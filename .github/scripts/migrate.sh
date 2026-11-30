#!/usr/bin/env bash
# Canlı veritabanındaki migration durumunu kontrol eder; izin verildiyse bekleyenleri çalıştırır.
#
# Gerekli ortam değişkenleri:
#   SITE_URL       ör. https://orduoryantiring.com.tr
#   MIGRATE_TOKEN  backend/.env MIGRATE_TOKEN ile aynı (GitHub Secret)
#   RUN_MIGRATIONS "true" ise bekleyenler çalıştırılır; değilse bekleyen varsa durur.
#
# Repodaki en yüksek migration numarasına kadar çalıştırır (up_to), sonra tekrar sorup doğrular.
set -euo pipefail

: "${SITE_URL:?SITE_URL gerekli}"
: "${MIGRATE_TOKEN:?MIGRATE_TOKEN gerekli}"
api="${SITE_URL%/}/api/system/migrations"
summary="${GITHUB_STEP_SUMMARY:-/dev/null}"
dir="${MIGRATIONS_DIR:-backend/database/migrations}"

repo_max=0
for f in "$dir"/[0-9][0-9][0-9]_*.sql; do
  n=$((10#$(basename "$f" | cut -c1-3)))
  (( n > repo_max )) && repo_max=$n
done

call() { # call <GET|POST> [json-body] → $code (HTTP kodu) ve $body (yanıt) değişkenlerini doldurur
  local tmp; tmp=$(mktemp)
  if [[ "$1" == POST ]]; then
    code=$(curl -sS -o "$tmp" -w '%{http_code}' --max-time 300 -X POST \
      -H "X-Migrate-Token: $MIGRATE_TOKEN" -H 'Content-Type: application/json' -d "$2" "$api" || true)
  else
    code=$(curl -sS -o "$tmp" -w '%{http_code}' --max-time 60 \
      -H "X-Migrate-Token: $MIGRATE_TOKEN" "$api" || true)
  fi
  body=$(cat "$tmp"); rm -f "$tmp"
}

fail() { echo "::error::$1"; echo "❌ $1" >> "$summary"; exit 1; }

call GET
case "$code" in
  200) ;;
  404) fail "Migration uç noktası kapalı ya da bulunamadı (404): sunucudaki backend/.env içinde MIGRATE_TOKEN tanımlı mı (en az 32 karakter)?" ;;
  403) fail "MIGRATE_TOKEN eşleşmiyor (403): GitHub Secret ile backend/.env içindeki değer aynı olmalı." ;;
  409) fail "$(echo "$body" | jq -r '.error.message // "schema_migrations tablosu yok"')" ;;
  *)   fail "Migration durumu alınamadı (HTTP $code): $(echo "$body" | head -c 300)" ;;
esac

applied_max=$(echo "$body" | jq -r '.applied_max')
pending=$(echo "$body" | jq -r '[.pending[].name] | join(", ")')
echo "Canlı DB: son uygulanan $applied_max · repodaki son $repo_max · bekleyen: ${pending:-yok}"

if [[ -z "$pending" ]]; then
  echo "✅ Veritabanı güncel (son migration: $(printf '%03d' "$applied_max"))." >> "$summary"
  exit 0
fi

if [[ "${RUN_MIGRATIONS:-false}" != "true" ]]; then
  {
    echo "### Canlıya uygulanmamış SQL var"
    echo "$pending"
    echo
    echo "Deploy'u **\"Bekleyen SQL'leri çalıştır\"** kutusu işaretli olarak tekrar başlatın."
  } >> "$summary"
  fail "Bekleyen SQL: $pending. Deploy'u 'Bekleyen SQL'leri çalıştır' kutusu işaretli başlatın."
fi

echo "Çalıştırılıyor (up_to=$repo_max): $pending"
call POST "{\"up_to\": $repo_max}"
if [[ "$code" != 200 ]]; then
  fail "Migration başarısız (HTTP $code): $(echo "$body" | jq -r '.error.message // empty' 2>/dev/null || echo "$body" | head -c 300). Frontend yüklenmedi."
fi
ran=$(echo "$body" | jq -r '[.ran[] | "\(.name) (\(.statements) komut)"] | join(", ")')
left=$(echo "$body" | jq -r '[.pending[].name] | join(", ")')
[[ -z "$left" ]] || fail "Çalıştırıldıktan sonra hâlâ bekleyen var: $left"

echo "Uygulandı: $ran"
echo "✅ Uygulanan SQL: $ran" >> "$summary"
