# Ordu Oryantiring Okul Sporları

**Onaylanan ilk sürüm** · [okulsporlari.orduoryantiring.com.tr](https://okulsporlari.orduoryantiring.com.tr/)

Öğretmen kendi okulunun sporcu havuzunu yönetir, yarışma seçer ve katılacak sporcuları kaydeder. Yönetici yarışmayı düzenler ve kayıtları OE2010'a aktarır. Ziyaretçiler katılımcıları, çıkış listelerini ve sonuçları giriş yapmadan izler.

**İlk sürümde yalnızca ferdi sıralama vardır.** Her sporcu kendi kategorisinde değerlendirilir. Bu belge ürün kararlarını ve kabul ölçütlerini tanımlar. Uygulamanın tamamlanma durumunu göstermez.

## 1. Sürüm sınırı

| Konu | İlk sürümdeki davranış |
| --- | --- |
| Ferdi sonuç | Canlı ve kesin sıralamalar kategori bazında gösterilir. Okul bilgisi filtreleme için kullanılabilir. |
| Takım işlemleri | Kayıtta takım seçimi, kadro oluşturma, takım puanı, takım listesi, takım sıralaması ve takım istatistiği yoktur. |
| Takım büyüklüğü | Takımın minimum ve maksimum büyüklüğü ferdi kaydı etkilemez. Takım sınırı aşılınca ne yapılacağı ertelendi. |
| Toplam kayıt kontenjanı | Yönetici yarışma ve kategori için okul başına ayrı bir toplam kayıt sınırı tanımlayabilir. Yalnızca açıkça tanımlanmış bu sınır uygulanır. Önceki örneklerdeki sayılar varsayılan değer sayılmaz. |

İleride takım değerlendirmesi açıldığında aynı kayıt ferdi ve takım değerlendirmesine girebilecek. Bir okul aynı yarışma ve kategoride en fazla bir takım çıkarabilecek. Takım büyüklüğü ayarları, puan hesabı ve sınırı aşan sporcuların durumu o aşamada ele alınacak.

## 2. Hesap, okul ve yetki

- Ana sitenin aktif yöneticileri aynı hesapla giriş yapar. Sunucu yönetici işlemlerinde güncel `is_admin` yetkisini kontrol eder. Yetki kaldırılınca okul sporları yönetimine erişim de sona erer. İki site oturumlarını ayrı tutar.
- Hakem veya kulüp yöneticisi olmak okul yetkisi vermez. Öğretmen kaydı da ana sitede kulüp veya yönetim yetkisi sağlamaz.
- Öğretmen ad soyad, e-posta, şifre ve tekrarı, telefon, ilçe ve okul bilgileriyle kaydolur. Şifre gösterme, e-posta tekilliği, telefon biçimi kontrolü, şifre sıfırlama, şifre değiştirme ve profil düzenleme desteklenir. Mevcut hesap sahibi kimliğini doğrulayarak okul başvurusu yapar.
- Öğretmen Ordu'nun 19 ilçesinden birini, ardından o ilçenin aranabilir okul listesinden okulunu seçer. Okul adı serbest metin olarak girilmez. Yönetici okulları ekler, düzenler ve pasife alır.
- **Yeni öğretmen hemen giriş yapar.** Okul bağlantısı onay beklerken veya reddedildiğinde yalnızca kendi profilini, başvuru durumunu ve herkese açık bilgileri görebilir. Yönetici onayından sonra okulun özel sporcu ve kayıt işlemleri açılır.
- Bir öğretmen aynı anda yalnızca bir okulu yönetebilir. Her okulda en fazla bir aktif öğretmen bulunur. Bu kural eşzamanlı onaylarda da korunur. Yönetici değişiklik yaptığında eski öğretmenin erişimi kesilir. Sporcu havuzu okulda kalır.
- Yönetici öğretmen ekler, bilgilerini düzenler, başvuruyu onaylar veya reddeder, okul bağlantısını değiştirir, okul sporları erişimini askıya alır ve şifre sıfırlama bağlantısı gönderir. Bu işlemler ana sitedeki bağımsız rolleri değiştirmez.

## 3. Öğretmenin yarışma günü ve kayıt akışı

**Genel Bakış · Sporcularım · Yarışma Kaydı · Profilim · Çıkış Yap**

Genel bakışta okul adı, sporcu sayısı, yarışmaya kayıtlı ve SI numarası eksik sporcu sayıları yer alır. Yarışma seçildiğinde tarih, saat, konum, yol tarifi, kayıt durumu, son kayıt zamanı, bülten, çıkış listesi ve okulun kayıtları birlikte gösterilir. Öğretmen kendi listesini PDF olarak indirebilir. Ayrı bir geçmiş yarışmalar menüsü yoktur.

1. **Havuza ekle.** Öğretmen ad, soyad, cinsiyet, tam doğum tarihi, kategori ve lisans numarasını girer. SI numarası isteğe bağlıdır. T.C. kimlik numarası alınmaz. Ad ve soyad OE2010 için ayrı tutulur. Formda yalnızca Kaydet ve İptal bulunur. Öğretmen sporcuları elle ekler, düzenler ve havuzdan kaldırabilir. Excel ile sporcu yüklemez.
2. **Yarışmayı seç.** Havuza eklenen sporcu kendiliğinden yarışmaya kaydolmaz. Öğretmen arama ve kategori filtresiyle bir veya birden fazla sporcu seçer.
3. **Yarışmaya ekle.** Uygun sporcuların kaydı hemen kesinleşir. Başarılı ve reddedilen kayıtlar gerekçeleriyle gösterilir. İkinci bir tamamlama adımı yoktur.
4. **Kaydı düzelt veya çıkar.** Öğretmen kayıt süresi içinde işlem yapabilir. Yarışmadan çıkarma havuzdaki sporcuyu silmez. Kapanan yarışmanın verilerini sonraki havuz değişiklikleri etkilemez. Kapanış sonrası düzeltmeyi yönetici yapar.

Sunucu okul yetkisini, kayıt aralığını, doğum tarihi ve cinsiyet uygunluğunu, varsa toplam kontenjanı ve mükerrer kayıtları doğrular. Okul havuzunda aynı lisansla ikinci kayıt oluşturulmaz. Aynı yarışmada aynı sporcu, lisans veya dolu SI numarası iki kez kullanılamaz. Boş SI numaraları çakışma sayılmaz. Yeni eğitim öğretim yılında kategori uygunluğu yeniden kontrol edilir.

## 4. Yönetici paneli

| Bölüm | İşlemler |
| --- | --- |
| Genel bakış | Öğretmenler, bekleyen başvurular, katılan okullar, havuz ve yarışma sayıları, eksik SI, cinsiyet, ilçe ve kategori dağılımları |
| Öğretmenler, okullar, sporcular | Arama, filtreleme, yetkilendirme, okul değişikliği, sporcu ve kayıt düzeltmeleri |
| Eğitim öğretim yılı ve kategoriler | Ad, kısa kod, cinsiyet, doğum tarihi aralığı, etkinlik durumu, yeni yıla kopyalama ve yarışmaya özel kontenjan |
| Yarışmalar | Ad, eğitim öğretim yılı, açıklama, tarih, saat, yer, Google Maps bağlantısı, kayıt aralığı, kategoriler, PDF bültenler, taslak ve yayın durumu |
| Kayıtlar ve SI | Kayıt ekleme ve çıkarma, kategori düzeltme, eksik SI filtresi, toplu SI girişi, kiralık SI listesi |
| Yayın ve içerik | Duyurular, dosyalar, ön ve kesin çıkış listeleri, canlı yayını açma veya kapatma, kesin sonuç yayımlama, güncelleme ve kaldırma |
| Sistem | Raporlar, dışa aktarma, işlem geçmişi ve site ayarları |

Kayıt penceresi Türkiye saatine göre otomatik açılıp kapanır. Yönetici süreyi değiştirebilir ve kaydı elle açıp kapatabilir. Yarışma için atanan geçici SI, sporcunun kalıcı SI numarasını değiştirmez.

## 5. Ziyaretçi ekranları ve yayın

Türkçe, mobil uyumlu arayüz ana sitenin logosunu, yeşilini ve tipografisini korur. Turuncu vurgular, sade kartlar, okunaklı tablolar, Lucide ikonları, açık ve koyu tema kullanılır.

Ana sayfada eğitim öğretim yılı, öne çıkan yarışma, konum, saat, kayıt durumu, bültenler, duyurular, iletişim, giriş, kayıt ve ana site bağlantısı bulunur. Yarışma durumuna göre kayıt, çıkış listesi, canlı sonuç ve kesin sonuç bağlantıları gösterilir.

- **Kayıtlı Sporcular** yalnızca yönetici listeyi açtığında, yayımlanan yarışmaya kayıtlı sporcuların ad soyad, okul ve kategori bilgilerini gösterir. Arama, okul ve kategori filtreleri ile sporcu, okul ve kategori sayıları bulunur. Okulun tüm havuzu yayımlanmaz.
- **Çıkış Listeleri** bölümünde ön, kesin ve güncellenmiş listeler yer alır.
- **Canlı Sonuçlar** son güncelleme zamanı, elle yenileme, 30 saniyede bir otomatik yenileme, sporcu arama, kategori ve okul filtreleri, liderle fark ve yarış durumlarını gösterir. Eksik hedef ve diskalifiye gibi durumlar geçerli derece sayılmaz.
- **Sonuçlar** bölümünde yarışma bazında kesin ferdi sıralama, ara zamanlar ve yayımlanmış PDF belgeleri bulunur.

Yukarıdaki yayınlara giriş gerekmez. Doğum tarihi, lisans ve SI numaraları ile öğretmen iletişim bilgileri kamuya açık API, indirilebilir dosya ve ekranlarda yer almaz. Kayıt formunda KVKK metni veya onay kutusu bulunmaz. Yayın öncesinde öğrenci bilgilerinin işlenmesi ve kamuya açıklanması için hukuki dayanak, aydınlatma yöntemi, saklama ve silme süreleri doğrulanır.

## 6. OE2010 ve dosyalar

- **Kayıt aktarımı** mevcut [CSV dışa aktarma kodundan](../backend/src/controllers/EventController.php) yararlanır. OE0001 biçimi, 58 sütun, noktalı virgül ve Windows-1254 korunur. Kulüp alanlarına okul, şehir alanına ilçe yazılır. Sporcu ID, ayrı ad ve soyad, doğum yılı, cinsiyet, kategori ve yarışmadaki SI kullanılır. T.C. kimlik numarası alanı boş kalır. Eksik SI kiralık olarak işaretlenir.
- **Canlı aktarım** hem OE2010 otomatik FTP gönderimini hem de yönetici panelinden elle HTML yüklemeyi destekler. Her yarışma ayrı dosya alanı kullanır. Ana sitenin [ortak canlı sonuç dosyası](../backend/public/api/results.php) okul sporları için kullanılmaz. Eksik veya bozuk yüklemede son geçerli sonuç ve güncelleme zamanı korunur.
- **Kesin sonuçlar** için mevcut [OE2010 sonuç okuyucusu](../backend/src/Services/ResultImportService.php) değerlendirilir. Ana sitenin sezon puanlama kuralları kendiliğinden uygulanmaz. Canlı ve kesin yayımlar ayrı yönetilir.
- **Yönetici raporları** tüm yarışmacılar, kategori, okul, eksik veya kiralık SI ve öğretmen iletişim listeleri için Excel çıktısı, okul listeleri ve yoklama için PDF çıktısı sunar.

## 7. Teknik yapı ve uygulama sırası

Aynı depoda ayrı bir `okul-sporlari-ui/` uygulaması (React, TypeScript, Vite, Tailwind), ortak PHP 8.3 backend ve mevcut MariaDB 10.6 üzerinde okul sporlarına özel tablolar kullanılır. Ana sitenin sporcuları ve yarışmaları ayrı kalır. Ortak hesap ve [yetki denetimi](../backend/src/core/Auth.php) korunur. [Ana sitenin başvuru akışı](../backend/src/controllers/AuthController.php) hesap onayını beklettiği için okul bağlantısının onayı ayrı tutulur.

Önerilen veri grupları okul ve öğretmen yetkileri, sporcu havuzu, eğitim öğretim yılı, yarışma, kategori, yarışma kategori ayarları, katılım kayıtları, dosyalar, sonuçlar, duyurular, ayarlar ve işlem geçmişidir. İlk şema doğrulandıktan sonra geriye uyumlu, tekrar çalıştırılabilir SQL değişiklikleri hazırlanır. Canlı veriler ve erişim bilgileri depoya eklenmez.

| Faz | Teslim ve doğrulama |
| --- | --- |
| 01–02 | Plan ve mevcut sistem analizi, ardından şema doğrulaması, veri modeli, yetkiler ve API |
| 03–05 | Arayüz temeli, ziyaretçi ekranları, öğretmen girişi ve okul onayı |
| 06–09 | Okul yönetimi, sporcu havuzu, yarışma, kategori ve kayıt akışı |
| 10–13 | Yönetici paneli, OE2010, SI, raporlar, çıkış listeleri, canlı ve kesin ferdi sonuçlar |
| 14–16 | İşlev, güvenlik ve mobil testler, yayın yapılandırması, yedek ve kontrollü geçiş |

[Geliştirme](DEVELOPMENT.md) ve [yayınlama](DEPLOY.md) belgeleri esas alınır. Yeni arayüz için ayrı GitHub Actions ve FTPS hedefi planlanır. cPanel'deki alt alan adı kökü, HTTPS ve API yönlendirmesi doğrulanır. Ortak backend güncellemeleri ana siteyle uyumlu tutulur. Veritabanı değişikliğinden önce yedek alınır.

## 8. İlk sürümün kabul kontrolleri

- [ ] Yeni öğretmen giriş yapabilir. Onaydan önce doğrudan API isteğiyle bile okulun özel verilerine erişemez. İki eşzamanlı başvuru aynı okula iki aktif öğretmen bağlayamaz.
- [ ] Yetki devrinde eski öğretmen erişimi kaybeder, yeni öğretmen mevcut havuzu görür. Ana sitede admin yetkisi kaldırılan kullanıcı yönetici işlemi yapamaz.
- [ ] Tek sporculu okul ferdi katılım ve sıralama için uygundur. Takım eşiği kaydı engellemez. Açıkça tanımlanan toplam kayıt kontenjanı eşzamanlı isteklerde de korunur.
- [ ] Birden çok sporcu seçildiğinde uygunsuz kategori, tekrar eden lisans ve dolu SI çakışması anlaşılır biçimde bildirilir. İki boş SI kabul edilir.
- [ ] Kapanıştan sonra öğretmen değişiklik yapamaz. Yönetici düzeltmeleri ve öğretmen kayıt değişiklikleri işlem geçmişinde izlenebilir. Silme işlemlerinde onay istenir.
- [ ] Örnek CSV Türkçe karakterlerle OE2010'a aktarılır. FTP ve elle yükleme aynı yarışma için ayrı ayrı denenir. Başka yarışmanın sonuçları değişmez.
- [ ] Halka açık listeler oturumsuz görüntülenir. Özel alanlar HTML, PDF ve API yanıtlarında bulunmaz. İlk sürümde yalnızca ferdi sıralama gösterilir.
- [ ] Parola saklama, giriş denemesi sınırlaması, CSRF koruması ve okul erişim kontrolleri sınanır. Mobil ve masaüstü ekranları gerçek test backend'iyle doğrulanır. Ana site için geriye dönük uyumluluk kontrolleri geçer.
