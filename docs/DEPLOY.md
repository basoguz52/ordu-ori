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
   - **Ne yüklensin?** `hepsi` (ya da yalnızca `sadece-backend` / `sadece-frontend`;
     çok dosya varsa `paket-indir` — aşağıya bakın)
   - **"Listelenen yeni SQL dosyalarını phpMyAdmin'de çalıştırdım"** — yalnızca SQL'leri
     gerçekten çalıştırdıysanız işaretleyin (aşağıya bakın)
4. Yeşil **Run workflow**. Çalışma listede belirir; tıklayıp adımları canlı izleyebilirsiniz.
5. Yeşil tik ✅ → bitti. Kırmızı çarpı ❌ → hangi adımda durduğu ve nedeni orada yazar.
6. Siteyi kontrol edin: ana sayfa, giriş, bir puan tablosu, canlı sonuçlar.

---

## Çok dosya olduğunda: zip ile elle yükleme (`paket-indir`)

FTP dosyaları tek tek gönderir; `vendor/` gibi binlerce dosyalık bir yükleme (ilk kurulum, kütüphane
güncellemesi) dakikalar sürer. Bu durumda:

1. **Run workflow** → **Ne yüklensin?** = `paket-indir` (SQL kutusu kuralı aynı). FTP'ye bağlanılmaz;
   test + build aynen yapılır.
2. Çalışma bitince sayfanın altındaki **Artifacts** bölümünden iki zip'i indirin:
   - `backend-paketi.zip` → cPanel Dosya Yöneticisi'nde **`backend/`** klasörüne yükleyin → zip'e sağ tık
     → **Extract** → hedef klasör `backend/` (var olan dosyaların üzerine yazılsın).
   - `web-paketi.zip` → **`public_html/`** klasörüne yükleyip aynı şekilde orada açın.
3. Zip dosyalarını silin.

Zip'lerin içinde deploy aracının kayıt dosyası (`.ftp-deploy-sync-state.json`) da var — aracın kendi
koduyla üretilir. Bu sayede bir sonraki normal deploy "bunlar zaten sunucuda" bilir ve yalnızca
farkları gönderir. `.env` ve sunucudaki diğer dosyalar zip'te yoktur, etkilenmez.

> Zip'i açtıktan sonra normal deploy'u `hepsi` ile bir kez çalıştırırsanız "0 değişiklik" görmelisiniz
> (aynı commit'ten). Bu, kurulumun doğru yapıldığının kontrolüdür.

---

## SQL (migration) kuralı

Veritabanı değişiklikleri hâlâ **elle** yapılır (phpMyAdmin) — otomatik SQL çalıştırmak paylaşımlı
hostingte riskli. İş akışı sadece unutmanızı engeller:

- `backend/database/migrations/APPLIED` dosyası = canlıda çalıştırılmış **son** SQL numarası
  (şu an `012`).
- Repoda bundan büyük numaralı bir `NNN_*.sql` varsa deploy **durur** ve listesini verir.
  Sebep: yeni PHP kodu yeni tablo/kolonu bekler; SQL'den önce yüklenirse site hata verir.

Yeni SQL çıktığında sıra:

1. phpMyAdmin'de listelenen SQL'leri **numara sırasıyla** çalıştırın.
2. Deploy'u **"…SQL dosyalarını çalıştırdım"** kutusu işaretli başlatın.
3. `APPLIED` dosyasını yeni numarayla güncelleyin (GitHub'da dosyayı açıp ✏️ ile düzenleyip
   kaydetmek yeterli; ya da Claude'a söyleyin). Böylece bir sonraki deploy kutusuz geçer.

> İlk deploy'da `013_auth_security.sql` ve `014_event_results_category_name.sql` bekliyor olacak.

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
`FTP_SERVER`, `FTP_WEB_USER`, `FTP_WEB_PASS`, `FTP_API_USER`, `FTP_API_PASS`.
Değerler girildikten sonra kimse göremez; iş akışı yalnızca yükleme anında kullanır.
Bir FTP şifresini cPanel'de değiştirirseniz buradaki secret'ı da güncelleyin.

---

## Sorun giderme

| Hata | Ne yapmalı |
|---|---|
| `Eksik secret: …` | Settings → Secrets'ta adı birebir aynı mı (büyük harf, alt çizgi)? |
| `Canlıya uygulanmamış SQL var` | Yukarıdaki SQL kuralı |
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
