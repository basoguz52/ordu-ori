#!/usr/bin/env bash
# Canlıya henüz uygulanmamış SQL migration'ı var mı?
#
# backend/database/migrations/APPLIED = canlıda phpMyAdmin'den çalıştırılmış SON migration numarası.
# Ondan büyük numaralı NNN_*.sql varsa deploy durur: yeni PHP kodu yeni tabloları/kolonları
# bekleyebilir, SQL'den önce yüklenirse site bozulur.
#
# SQL'leri çalıştırdıysanız deploy'u "Yeni SQL'leri çalıştırdım" kutusu işaretli başlatın
# (SQL_APPLIED=true) ve APPLIED dosyasını güncelleyin.
set -euo pipefail

dir="${1:-backend/database/migrations}"
applied_file="$dir/APPLIED"
summary="${GITHUB_STEP_SUMMARY:-/dev/null}"

if [[ ! -f "$applied_file" ]]; then
  echo "::error::$applied_file bulunamadı."
  exit 1
fi
applied=$((10#$(tr -dc '0-9' < "$applied_file")))

pending=()
for f in "$dir"/[0-9][0-9][0-9]_*.sql; do
  [[ -e "$f" ]] || continue
  num=$((10#$(basename "$f" | cut -c1-3)))
  (( num > applied )) && pending+=("$(basename "$f")")
done

if (( ${#pending[@]} == 0 )); then
  echo "Bekleyen migration yok (canlıda son uygulanan: $(printf '%03d' "$applied"))."
  echo "✅ Bekleyen SQL yok." >> "$summary"
  exit 0
fi

{
  echo "### Canlıya uygulanmamış SQL dosyaları"
  echo
  for p in "${pending[@]}"; do echo "- \`$p\`"; done
  echo
  echo "phpMyAdmin'de numara sırasıyla çalıştırın, sonra \`$applied_file\` dosyasını güncelleyin."
} >> "$summary"

if [[ "${SQL_APPLIED:-false}" == "true" ]]; then
  echo "::warning::Bekleyen SQL: ${pending[*]} — 'çalıştırdım' onayı verildi, deploy devam ediyor. APPLIED dosyasını güncellemeyi unutmayın."
  exit 0
fi

echo "::error::Canlıya uygulanmamış SQL var: ${pending[*]}. Önce phpMyAdmin'de çalıştırın, sonra deploy'u 'Yeni SQL'leri çalıştırdım' kutusu işaretli başlatın."
exit 1
