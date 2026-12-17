# Otomatik Deploy (GitHub Actions → cPanel)

Siteyi canlıya almak artık elle FTP gerektirmiyor: GitHub'da bir düğmeye basınca kod test edilir,
derlenir ve yalnızca değişen dosyalar sunucuya yüklenir.

İş akışı dosyası: `.github/workflows/deploy.yml` · yardımcı betikler: `.github/scripts/`

---

## Kısaca nasıl çalışıyor?

```
Siz: GitHub → Actions → "Deploy (canlı)" → Run workflow
        │
        ▼
GitHub'ın sunucusunda (sizin bilgisayarınız ya da hosting değil):
  1. Kodu main dalından alır
  2. FTP şifreleri tanımlı mı? (Secrets)          ── eksikse durur
  3. Canlıya uygulanmamış SQL var mı?             ── varsa durur, hangi SQL olduğunu yazar
  4. PHP 8.3 kurar → birim testlerini çalıştırır  ── test kırmızıysa durur
  5. vendor/'ü canlı için kurar (--no-dev: PHPUnit yok)
  6. Frontend'i derler (npm run build)
  7. Yüklenecek dosyaları iki pakete ayırır:
       backend paketi  → src/, public/index.php, vendor/
       web paketi      → index.html, assets/
  8. FTPS (şifreli FTP) ile yükler:
       deploy-api hesabı → /home/orduory1/backend
       deploy-web hesabı → /home/orduory1/public_html
        │
        ▼
Site güncel ✅  (Actions sayfasında özet + her adımın kaydı)
```

**Yalnızca değişenler gider:** Yükleme aracı sunucuda küçük bir kayıt dosyası tutar
(`.ftp-deploy-sync-state.json`). Her seferinde bununla karşılaştırıp yalnızca değişen dosyaları
gönderir. İlk deploy tüm dosyaları yükler (vendor/ ~4.300 dosya, birkaç dakika sürebilir); sonrakiler
genellikle saniyeler sürer.

**Hiç dokunulmayanlar:** Araç sadece **kendi yüklediği** dosyaları günceller/siler. Şunlar her zaman
olduğu gibi kalır:

| Yer | Neden |
|---|---|
| `backend/.env` | Gerçek şifreler burada |
| `private_uploads/` | TC'li CSV'ler — deploy hesapları buraya erişemez bile |
| `public_html/uploads/` | Görseller ve OE2010 sonuç dosyaları |
| `public_html/api/` | Backend'e yönlendiren dosya + `results.php` |
| `public_html/docs/`, `favicon.ico` | Repoda yok, elle konmuş |
| `public_html/.htaccess`, `.well-known/` | cPanel/SSL ayarları |
| `backend/database/` | SQL'ler phpMyAdmin'den elle çalıştırılır |

---

## Deploy nasıl yapılır?

1. Değişiklik PR olarak `main`'e merge edilmiş olsun.
2. GitHub'da repo → üstte **Actions** sekmesi → solda **Deploy (canlı)**.
3. Sağda **Run workflow** düğmesi → açılan kutuda:
   - **Use workflow from:** `main` (değiştirmeyin)
   - **Ne yüklensin?** `hepsi` (ya da yalnızca `sadece-backend` / `sadece-frontend`)
   - **"Bekleyen SQL'leri canlı veritabanında çalıştır"** — yalnızca PR'da yeni bir SQL dosyası
     varsa işaretleyin (aşağıya bakın)
4. Yeşil **Run workflow**. Çalışma listede belirir; tıklayıp adımları canlı izleyebilirsiniz.
5. Yeşil tik ✅ → bitti. Kırmızı çarpı ❌ → hangi adımda durduğu ve nedeni orada yazar.
6. Siteyi kontrol edin: ana sayfa, giriş, bir puan tablosu, canlı sonuçlar.

---

## SQL (migration) — artık iş akışı çalıştırıyor

Akış görseli: [`deploy-akisi.svg`](deploy-akisi.svg)

- Canlı veritabanı hangi SQL dosyalarının uygulandığını kendi **`schema_migrations`** tablosunda
  tutar (bkz. `016_schema_migrations.sql`).
- Backend yüklendikten sonra iş akışı sunucuya sorar: `GET /api/system/migrations` →
  "son uygulanan kaç, bekleyen hangileri?"
- **Bekleyen yoksa** devam eder (normal günlerde hep böyle).
- **Bekleyen varsa ve kutu kapalıysa** durur, listeyi gösterir — hiçbir SQL çalışmaz.
- **Bekleyen varsa ve kutu işaretliyse** `POST /api/system/migrations` ile sunucu bekleyen dosyaları
  numara sırasıyla çalıştırır ve tabloya yazar; tekrar sorup doğrular. Hata olursa durur, frontend
  yüklenmez; hangi dosyanın kaçıncı komutunda hata olduğu yazar.

**Güvenlik:** Uç nokta yalnızca `X-Migrate-Token` başlığıyla çalışır (sunucuda `backend/.env`
`MIGRATE_TOKEN`, GitHub'da aynı değerde `MIGRATE_TOKEN` secret'ı). Token tanımlı değilse uç nokta
kapalıdır (404). İstekte SQL kabul edilmez — yalnızca sunucudaki `backend/database/migrations/NNN_*.sql`
dosyaları çalışır. Aynı anda iki çalıştırma veritabanı kilidiyle engellenir.

**Yeni SQL yazarken:** dosya `NNN_aciklama.sql` adında, **tekrar çalıştırılabilir** (`IF NOT EXISTS`,
`IF EXISTS`, `INSERT IGNORE`) ve geriye uyumlu olmalı (yeni kod yüklendikten birkaç saniye sonra
çalışır). Hata durumunda düzeltip deploy'u tekrar çalıştırmak güvenli olmalı.

**Elle çalıştırma (yedek yol):** SQL'i phpMyAdmin'de çalıştırdıysanız tabloya da işleyin:
`INSERT IGNORE INTO schema_migrations (number, name) VALUES (17, '017_ornek.sql');`

---

## Ayarlar (bir kez yapıldı)

**cPanel FTP hesapları**

| Hesap | Kök klasör | Kim kullanır |
|---|---|---|
| `deploy-web@` | `public_html` | Bu iş akışı |
| `deploy-api@` | `backend` | Bu iş akışı |
| `yaris@` | `public_html/uploads` | OE2010 (canlı + sonuç HTML) |
| `puan@` | `private_uploads/results-inbox` | OE2010 puan CSV'si |

**GitHub Secrets** (repo → Settings → Secrets and variables → Actions):
`FTP_SERVER`, `FTP_WEB_USER`, `FTP_WEB_PASS`, `FTP_API_USER`, `FTP_API_PASS`, `MIGRATE_TOKEN`
(son ikisi sunucudaki `backend/.env` `MIGRATE_TOKEN` ile aynı değer).
Değerler girildikten sonra kimse göremez; iş akışı yalnızca yükleme anında kullanır.
Bir FTP şifresini cPanel'de değiştirirseniz buradaki secret'ı da güncelleyin.

---

## Sorun giderme

| Hata | Ne yapmalı |
|---|---|
| `Eksik secret: …` | Settings → Secrets'ta adı birebir aynı mı (büyük harf, alt çizgi)? |
| `Bekleyen SQL: …` | PR'da yeni SQL var → deploy'u "Bekleyen SQL'leri çalıştır" işaretli başlatın |
| `Migration uç noktası kapalı (404)` | Sunucudaki `backend/.env` içinde `MIGRATE_TOKEN` yok ya da 32 karakterden kısa |
| `MIGRATE_TOKEN eşleşmiyor (403)` | GitHub secret ile `.env` değeri farklı |
| `schema_migrations tablosu yok` | `016_schema_migrations.sql` phpMyAdmin'de bir kez çalıştırılmalı |
| `Migration başarısız` | Mesajdaki dosya/komutu düzeltin (PR), deploy'u tekrar çalıştırın |
| Birim testleri kırmızı | Kod hatası — deploy bilerek yapılmadı. Claude'a logu gösterin. |
| FTP `530 Login incorrect` | Kullanıcı adı tam haliyle mi (`deploy-web@orduoryantiring.com.tr`)? Şifre doğru mu? |
| FTP bağlantı/zaman aşımı | `FTP_SERVER` doğru mu? (cPanel → FTP Hesapları → "FTP İstemcisini Yapılandır") |
| Site açılıyor ama eski | Tarayıcıyı yenileyin; `index.html` önbelleğe alınmıyor, bir yenileme yeter |

**Geri alma:** Sorunlu değişiklik `main`'de geri alınır (revert PR) ve deploy yeniden çalıştırılır.
SQL değişiklikleri geri alınmaz — bu yüzden SQL'ler her zaman geriye uyumlu yazılır.

**Elle deploy hâlâ mümkün:** İş akışı bozulursa eski yöntemle (dosyaları FTP ile yükleme) devam
edilebilir. Aynı paketi yerelde üretmek için:

```bash
(cd backend && composer install --no-dev --optimize-autoloader)
(cd tof-ui && npm ci && npm run build)
.github/scripts/stage.sh _deploy   # _deploy/web → public_html, _deploy/api → backend
```

---

## Kök `.htaccess` (bir kez elle)

`backend/reference/prod/htaccess-root.txt` önerilen halidir: yedek/gizli dosyaları (`.zip`, `.sql`,
`.env`, nokta ile başlayanlar — CI/CD'nin kayıt dosyası dahil) web'e kapatır, olmayan `assets/`
dosyasına 404 döner, güvenlik başlıklarını ekler. Sunucudaki `public_html/.htaccess`'i bununla
güncellerken en alttaki cPanel PHP bloğunu olduğu gibi bırakın. İş akışı bu dosyaya dokunmaz.

## Okul Sporları alt alanı

**Deploy (Okul Sporları)** yalnızca main üzerinden elle başlatılır. Ana site arayüzü ve ortak backend bu akışla yüklenmez. İlk yayında önce ortak backend ve 017 migration işlemini tamamlayın. Sonraki arayüz değişikliklerinde yalnızca okul iş akışını çalıştırabilirsiniz.

- Alt alan belge kökü ile backend klasörü aynı üst dizinde olmalıdır. Alt alan PHP 8.3 ve .htaccess yönlendirmesini desteklemelidir.
- FTP_SERVER, FTP_OKUL_USER ve FTP_OKUL_PASS kullanılır. FTPS sunucu adı okul önizlemesinde doğrulanan talita.veridyen.com adresidir. Sağlayıcı değişirse sertifika adını ve alan IP eşleşmesini yeniden doğrulayın.
- İlk çalıştırmadan önce mevcut index.html dosyasının yedeğini alın. İş akışı alt alanı geçici bir dosyayla doğrular, assets ve yalnızca okul API'sine yönlendiren api dosyalarını yükler. home ve directory yanıtlarını doğrulayıp index.html dosyasını en son değiştirir. Uzak dizine toplu silme uygulanmaz.
- Geri dönüşte önceki index.html yedeğini geri yükleyin. Bu yalnızca arayüzü geri alır. Backend ve veritabanı ayrıca yönetilir.
