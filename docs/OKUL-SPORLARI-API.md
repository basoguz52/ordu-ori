# Okul Sporları API • Faz 2

[Ürün planı](OKUL-SPORLARI.md) · [Yerel geliştirme](DEVELOPMENT.md)

## Kurulum

MariaDB 10.6'da önce mevcut şemayı ve 016 kaydını doğrulayın. Özellikle
`users.id` alanı INT UNSIGNED, e-posta benzersiz ve kullanıcı tablosu InnoDB
olmalı. 017, mevcut hesaplara varsayılan olarak kapalı olan `school_only`
işaretini ve okula özel tabloları ekler. Bu işaret yeni öğretmen hesabının
ana sitenin rol gerektirmeyen üye işlemlerini kullanmasını önler. Mevcut
kullanıcılar aynı kimlikle başvurabilir. Okulun onayı `users.status` değerini
değiştirmez.

Canlıya geçişte yedekten sonra [yayın akışı](DEPLOY.md) üzerinden 017'yi
uygulayın. Docker başlangıç kopyası `docker/db/init/17_school_sports.sql`
ile aynıdır. İlçeler hazır gelir. Okulların adları ayrıca girilir.

## HTTP

Tüm yolların başına `/api/school` eklenir. İlk olarak `GET /directory`
çağrılır. İstemci aynı host üzerinde `SCHOOLSESSID` çerezini korur ve
yazma isteklerinde `SCHOOL-XSRF-TOKEN` değerini `X-CSRF-Token` başlığına
kopyalar. İstek gövdeleri JSON biçimindedir.

| İstek | Girdi ve davranış |
| --- | --- |
| GET /directory | Aktif okullar ve ilçeler |
| POST /register | full_name, email, password, password_confirm, phone_number, school_id. Başvuru bekler, hesap hemen giriş yapabilir. |
| POST /login | email, password. Mevcut giriş denemesi sınırları geçerlidir. |
| POST /logout | Oturumu kapatır. |
| GET /me | Profil ve varsa okul bağlantısı |
| POST /applications | Giriş yapan kullanıcı için school_id. Reddedilmiş bir başvuru yenilenebilir. |
| GET /athletes | Onaylı öğretmenin aktif okuluna ait arşivlenmemiş sporcular. Okul kimliği oturumdan belirlenir. |
| POST /admin/schools | district_id, name |
| GET /admin/teachers | Öğretmen başvuruları, okul ve iletişim bilgileri |
| PUT /admin/teachers/{id} | Başvuru kimliği ile status alanını günceller. |

Yönetici bekleyen başvuruyu onaylar (approved) veya reddeder (rejected).
Onaylı bağlantıyı askıya alabilir (suspended). Askıdan sonra yeniden
onay veya ret mümkündür. Devirde önce mevcut öğretmen askıya alınır,
ardından yeni öğretmen onaylanır. Benzersiz indeks aynı okula iki onay
verilmesini engeller (HTTP 409). Sporcular okulda kalır.

## Yerel doğrulama

[PHPUnit testlerini](DEVELOPMENT.md) çalıştırın. Ek HTTP testi yalnızca
ayrı bir yerel test veritabanında çalıştırılmalıdır. Test kalıcı örnek
hesap ve okul satırları oluşturur. 013 ve 017 dahil migration'ları
uygulayın ve iki veya daha fazla PHP işçisiyle API'yi başlatın.
Örneğin backend dizininde, test veritabanı ortam değişkenleri ayarlıyken

```sh
PHP_CLI_SERVER_WORKERS=3 php -S 127.0.0.1:17624 public/index.php
```

Ayrı terminalde, test yöneticisi için TEST_ADMIN_EMAIL ve TEST_ADMIN_PASSWORD
ortam değişkenlerini ayarlayıp depo kökünde `python3 tests/school_api.py`
çalıştırın. Test, iki bağımsız oturumdan aynı okula eşzamanlı onay
gönderir. Tek başarı, tek çakışma ve erişimin devredilmesini doğrular.

Sonuç yayınlama uçları sonraki fazlardadır.

## Sporcu havuzu ve yarışma kayıtları

- GET `/api/school/panel` dönem, kategori, yarışma, okul havuzu ve yarışma kayıtlarını döndürür. Yönetici okul seçimini `school_id` ile yapar. Öğretmenin okulu her istekte onaylı bağlantısından belirlenir.
- POST `/api/school/admin/config/{seasons|categories|events}` yöneticiye açıktır. Kategori ve yarışmada güncelleme için gövdede id kullanılır. Yeni yıl oluştururken copy_from verilirse kategoriler pasif kopyalanır. Tarihler Türkiye saatinde girilir. Her kategori bağlantısında school_limit boşsa kontenjan sınırsızdır.
- POST `/api/school/athletes`, PUT ve DELETE `/api/school/athletes/{id}` havuz işlemleridir. Kaldırma arşivler. Aynı lisans ve doğum tarihiyle yeniden ekleme eski havuz kaydını etkinleştirir.
- POST `/api/school/events/{event}/entries` için athlete_ids dizisi gönderilir. Yanıttaki results her sporcu için registration_id veya error içerir. DELETE aynı yola registration_id ile gönderilir. Yönetici gövdeye school_id ekler. Havuz değişiklikleri kayıt anındaki bilgileri değiştirmez.
- PUT `/api/school/profile` ve POST `/api/school/password` ortak hesap profilini ve şifresini günceller.

Aynı test yöneticisiyle `python3 tests/school_races.py` çalıştırın. Bu test de yalnızca geçici yerel veritabanı içindir. Eşzamanlı kontenjan testi için birden fazla PHP işçisi gerekir.
