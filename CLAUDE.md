# orduoryantiring.com.tr — Rewrite Projesi

Ordu oryantiring tanıtım + yarışma kayıt/sonuç sistemi. Canlıdaki eski sitenin davranışı korunarak
iç mimarisi baştan yazıldı, üstüne yeni özellikler eklendi (CMS, admin/rol, hakem profili, puanlı
sonuçlar, sezon tablosu). **Yeni sürüm canlıda çalışıyor**; iş artık bakım + yeni özellik.

- Çalıştırma, test hesapları, mimari ayrıntılar: `docs/HANDOFF.md`, `docs/DEVELOPMENT.md`
- Eski sitenin analizi (ekran envanteri, ilk şema): `orduoryantiring-analiz.md` — tarihsel referans

## Kısıtlar

- **Hosting: paylaşımlı cPanel (LiteSpeed, PHP 8.3), yalnızca FTP.** Sunucuda SSH/Composer/CLI yok.
  Deploy **GitHub Actions** ile (`.github/workflows/deploy.yml`, elle tetiklenir; ayrıntı `docs/DEPLOY.md`):
  test → `composer install --no-dev` → frontend build → FTPS ile yalnızca değişen dosyalar
  (`deploy-api@` → `backend/`, `deploy-web@` → `public_html/`). Deploy'u kullanıcı başlatır.
- **Migration'ları deploy iş akışı çalıştırır** (016'dan itibaren): canlı DB kendi kaydını
  `schema_migrations` tablosunda tutar; backend yüklendikten sonra `.github/scripts/migrate.sh`
  token korumalı `/api/system/migrations` uç noktasına sorar, bekleyen varsa kullanıcı "Bekleyen SQL'leri
  çalıştır" kutusunu işaretlediyse sunucudaki dosyaları sırayla uygular (`App\Services\MigrationRunner`;
  istekte SQL alınmaz). Her yeni SQL **tekrar çalıştırılabilir** ve geriye uyumlu yazılır
  (`ADD COLUMN IF NOT EXISTS`, `DROP ... IF EXISTS`, `CREATE TABLE IF NOT EXISTS`, `INSERT IGNORE`) ve
  yerelde en az iki kez üst üste çalıştırılarak doğrulanır. phpMyAdmin artık yalnızca yedek yol.
- Prod: PHP 8.3, MariaDB 10.6. Yerel Docker da bununla eşleşir.

## Yapı

- `backend/` — elle yazılmış PHP: `public/index.php` (route'lar) + `src/core/Router.php`,
  `src/controllers/*` (namespace'siz), `src/Models` (`App\Models`, Eloquent capsule),
  `src/Services` (iş kuralları, `App\Services`), `src/Support` (`App\Support`; hatalar `ApiException`).
  Tek yetki katmanı `src/core/Auth.php` (`requireUser/requireRole/requireAdmin`; admin süper kullanıcı),
  CSRF `src/core/Csrf.php`, gizli dosya deposu `src/core/PrivateStorage.php`.
- `backend/database/migrations/NNN_*.sql` — kaynak migration'lar; kopyaları `docker/db/init/NN_*.sql`
  (Docker DB ilk oluşurken yüklenir; mevcut volume'a yenileri **elle** uygulanmalı).
- `tof-ui/` — yeni frontend: Vite + React + TypeScript + Tailwind + shadcn tarzı bileşenler +
  TanStack Query, tek axios istemcisi `src/lib/apiClient.ts`. Public sayfalar `src/pages/public`,
  panel `/app` altında `src/pages/app`, rol kapıları `auth/ProtectedRoute.tsx` (`RoleGate`).
  Route'lar `src/router/router.tsx`: sayfalar `lazyWithReload` ile ayrı chunk (deploy sonrası eski chunk
  hatasında sayfa bir kez yenilenir); sekme başlığı route `handle: h("…")` + `components/layout/PageTitle`,
  içerik başlığı için `usePageTitle()`.
- `tof-ui-legacy/` — eski frontend, yalnızca referans.
- `deploy/` — FTP paketi (**git'te yok**, `.gitignore`). Ana kılavuz `deploy/OKU-BENI.md`.

## Deploy akışı

1. Değişiklik PR ile `main`'e merge edilir.
2. Kullanıcı GitHub → Actions → "Deploy (canlı)" → Run workflow (PR'da yeni SQL varsa "Bekleyen SQL'leri
   çalıştır" kutusunu işaretler). Akış: `docs/deploy-akisi.svg`.
3. Sıra: test → build → backend yükle → migration kontrol/çalıştır → frontend yükle.
4. CI/CD **yalnızca** `backend/{src,public/index.php,vendor,database/migrations}` ve
   `public_html/{index.html,assets}` yükler.
   `.env`, `uploads/`, `private_uploads/`, `public_html/{api,docs,.htaccess,favicon.ico}` dokunulmaz.
   Sunucu yapısı: `/home/orduory1/{backend,public_html,private_uploads}`; FTP: `yaris@` → `public_html/uploads`,
   `puan@` → `private_uploads/results-inbox`. Kök `.htaccess` önerisi: `backend/reference/prod/htaccess-root.txt`.
5. `deploy/` klasörü (git'te yok) elle FTP için eski paket; artık yalnızca yedek yöntem.

## Önemli iş kuralları

- **Ferdi puan** = `round(birincinin süresi × 1000 / sporcunun süresi)`, yarış **günü** + kategori
  başına; MP/DNF/DSQ/DNS = 0. Çok günlü yarışta genel sıra = günlük puanların toplamı.
  (`App\Services\ResultImportService`, `ResultController`)
- **Puan dışı** (`App\Services\ScoringRules`): adı "Yeni Başlayan" içeren kategoriler (Türkçe/ASCII,
  harf duyarsız; sitedeki `categories.name` **ya da** CSV'den saklanan `event_results.category_name`)
  ve **tasnif dışı** sporcular (OE2010 CSV `td` sütunu = X → durum `TD`) listelenir ama sıra/puan
  almaz, birincinin süresine katılmaz, sezon tablosuna girmez. `NC` ayrı: sıralama dışı (süresiz OK /
  bilinmeyen tasnif kodu), sezon tablosunda kalır. Eski içe aktarmalarda td ve CSV kategori adı yok →
  o yarışlar panelden yeniden "İçe aktar" yapılmalı.
- Sonuç kaynağı OE2010 "Raporu dışa aktar" → CSV (noktalı virgül, Windows-1254). Kolonlar başlık adına
  göre değil **sıraya göre** okunur. Sporcu eşleştirme TC (Text1–3, checksum'lı) → kiralık olmayan çip;
  eşleşmeyenler ad/kulüp ile yine listelenir.
- **CSV TC kimlik no içerir → asla public klasöre konmaz.** Gizli depo:
  `private_uploads/results-inbox/<folder_key>/gun<N>.csv`. Panel yüklemesi ve ayrı FTP hesabı
  (`puan@`, dizini bu gelen kutusu) aynı yere yazar. Puanlar yalnızca admin "İçe aktar" deyince
  değişir (canlı/otomatik puan bilinçli olarak yok).
- **Yarışma fotoğrafları / haritaları**: `events.photos_url` (dış albüm linki, yalnızca http(s)) ve
  `event_files.kind = 'maps'` (PDF, bülten gibi). Haritalar ziyaretçiye **yarışın bitiş tarihinden sonraki
  gün** (Europe/Istanbul) açılır — öncesinde API `maps_url` hiç dönmez; admin her zaman görür
  (`maps_public` bayrağı). Gösterim yalnızca yarış sonrası sayfalarda: Sonuçlar ve Puan Tablosu
  (`components/events/EventMediaLinks`); Yarışmalar sayfasında yok.
- **Sezon tablosu**: yalnızca `events.counts_for_season = 1` yarışlar; her yarış günü ayrı sütun;
  kayıtsız sporcular ad + kulüp ile birleştirilir. Sezon Eylül'de başlar.
- Public API yanıtlarında TC/çip numarası gibi kişisel veri dönülmez.

## Yerel ortam notları

- Docker (php 8.3 + mariadb 10.6, API :8000, DB host portu 3307). Bu makinede BIOS'ta SVM kapalıyken
  Docker açılmıyor; o durumda XAMPP'in `php.exe` + MariaDB'si ile **ayrı bir test DB'sinde**
  (`docker/db/init/*.sql` yüklenerek) `php -S 127.0.0.1:8000 -t backend/public backend/public/index.php`
  ile test edilir, iş bitince test DB'si silinir.
- Birim testleri: `cd backend && composer test` (PHPUnit; puan hesabı, OE2010 CSV okuyucu, TC doğrulama;
  DB gerektirmez). Diğer değişiklikler gerçek DB'ye karşı API + tarayıcıda doğrulanır.
- Sunucuya giden `vendor/` **`composer install --no-dev`** ile üretilir (PHPUnit canlıya gitmez).

## Durum

Tamamlandı ve canlıda: tüm backend modülleri (Auth, kulüp/kategori, sporcu, yarış + dosyalar/SKB,
kayıt, iletişim, CMS, kurumsal, hakem, admin), yeni frontend, CSRF, CORS whitelist, `.env`,
puanlı sonuçlar (migration 011), sezon puan tablosu (migration 012). Canlıya uygulanmış son
migration: **015** (fotoğraf/harita). 016 (`schema_migrations`) son kez elle çalıştırılacak; sonrası
iş akışıyla.

Kalan işler:
1. **SMTP şifre rotasyonu** (kullanıcı) — eski şifre repoda düz metin durmuştu.
2. **Legacy kolon temizliği**: `events.bulletin_path/oncikis_path/kesincikis_path` hâlâ `event_files`
   ile birlikte kullanılıyor; veriyi `event_files`'a taşıyıp kolonları ve kod yollarını kaldırmak.
3. Docker DB'sine 011–012'yi uygulamak (Docker çalışınca).
4. Ertelendi: kulüp puanı (kural belirlenince), canlı sonuçların ham OE2010 HTML yerine düzgün sayfa
   olması.
5. Duyurular/Haberler/Kurumsal içerik girişi (kullanıcı, panelden).
