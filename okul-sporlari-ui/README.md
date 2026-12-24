# Ordu Oryantiring • Okul Sporları

React, TypeScript ve Vite arayüzü. [Okul API'si](../docs/OKUL-SPORLARI-API.md) ve 017 tabloları gerekir. Ana site ile aynı kullanıcı hesaplarını ve ayrı oturum çerezlerini kullanır.

## Yerel geliştirme

Node.js 22.12+ ile bu dizinde çalıştırın.

```sh
npm ci
SCHOOL_API_TARGET=http://127.0.0.1:17624 npm run dev
```

Vite varsayılan olarak /api isteklerini http://127.0.0.1:8000 adresine aktarır. SCHOOL_API_TARGET yalnızca geliştirme sunucusunun hedefidir. Yayında aynı alan adının /api/school yolları ortak PHP uygulamasına yönlendirilmelidir. npm run build çıktısı dist dizinindedir.

- Ana sayfa, yarışmalar ve duyurular GET /api/school/home üzerinden yayımlanmış verileri yükler. Yarışma saatleri Türkiye yerel saatiyle gösterilir.
- Öğretmenler #kayit veya #giris üzerinden okul başvurusuna, yöneticiler #panel üzerinden okul ve başvuru işlemlerine ulaşır. Şifre sıfırlama ve iletişim ana site üzerinden yürür.
- Onaylı öğretmenler havuzlarını yönetebilir, sporcularını yarışmaya ekleyip çıkarabilir. Yönetici dönem, kategori ve yarışma tanımlar. Sonuçlar sonraki aşamadadır.

## Tarayıcı testleri

Playwright için `npx playwright install chromium` çalıştırın veya CHROMIUM_PATH ile kurulu tarayıcıyı belirtin. `npm test` mobil menü, tema ve dört ekran genişliğini kontrol eder. Vite açıksa testler mevcut 5173 sunucusunu kullanır.

İkinci test için yalnızca ayrı bir yerel test veritabanı kullanın. TEST_ADMIN_EMAIL ve TEST_ADMIN_PASSWORD ortam değişkenleri sağlanırsa yeni okul ve öğretmen oluşturur, başvuruyu onaylar ve askıya alır. Bu örnek kayıtlar veritabanında kalır.
