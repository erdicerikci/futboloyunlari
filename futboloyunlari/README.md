# ⚽ Futbol Arenası

Who Am I?, Hangisi Değerli?, Futbol Grid, Bütçe Avcısı, Bağlantı Zinciri, Hızlı Kimlik Avı, 3-2-1 vs Bot, 1v1 Düello ve 5-4-3-2-1 artık tek bir adreste:

**https://erdicerikci.github.io/futboloyunlari/**

Her oyunun doğrudan bağlantısı da var: `#whoami`, `#value`, `#grid`, `#budget`, `#chain`, `#quiz`, `#321-tekli`, `#321-coklu`, `#54321`
(örnek: `.../futboloyunlari/#grid`).

## Kurulum (bir kez)

1. **Yeni tabloyu** (Futbol Arenası) aç → **Uzantılar → Apps Script**.
2. `Code.gs` içeriğini sil, `backend/Code.gs` dosyasının tamamını yapıştır, kaydet.
   (İstersen ⚙️ Proje ayarları → "appsscript.json dosyasını göster" açıp `backend/appsscript.json` içeriğini de yapıştır.)
3. Üstteki fonksiyon listesinden **`tumSifreleriHashle`** seç → **Çalıştır**. İzin iste­diğinde onayla.
   Bu, Kullanicilar sayfasındaki okul numarası şifrelerini geri çevrilemez biçime (hash) dönüştürür. Öğrenciler yine aynı şifreyle giriş yapar.
4. **Dağıt → Yeni dağıtım → Web uygulaması**
   - Şu kullanıcı olarak yürüt: **Ben**
   - Erişimi olanlar: **Herkes**
5. Verilen `/exec` adresini kopyala, `js/config.js` içindeki `API_URL` yerine yapıştır.
6. Bu klasördeki her şeyi (`backend/` hariç da olabilir) **futboloyunlari** reposuna yükle; eski `index.html`'in üzerine yazılsın.
7. **whoami** ve **3-2-1game** repolarındaki `index.html` yerine `yonlendirme/` klasöründeki dosyaları koy. Eski bağlantılar yeni siteye yönlenir.

Kodu sonradan güncellersen: **Dağıt → Dağıtımları yönet → ✏️ Düzenle → Sürüm: Yeni sürüm**. Böylece `/exec` adresi değişmez.

## Öğretmen için editör fonksiyonları

Apps Script editöründe çalıştırılır (parametreli olanlar için küçük bir sarmalayıcı fonksiyon yazıp onu çalıştır):

| Fonksiyon | Ne yapar |
|---|---|
| `tumSifreleriHashle()` | Düz metin şifreleri hash'ler (ilk kurulum; tekrar çalıştırmak zararsız) |
| `sifreSifirla('ahmet_yilmaz', '101')` | Öğrencinin şifresini sıfırlar, giriş kilidini kaldırır |
| `ogrenciEkle('ayse_kaya', '205')` | Yeni öğrenci ekler (şifresi hash'li yazılır) |
| `onbellegiTemizle()` | FutbolcuBilgileri'ni değiştirdiysen hemen yansıtır (yoksa en geç 6 saatte yenilenir) |
| `tumOturumlariKapat()` | Herkesin oturumunu kapatır (ör. bir tahta şifresi sızdıysa) |

Örnek sarmalayıcı:

```js
function sifirlaAhmet() { sifreSifirla('ahmet_yilmaz', '101'); }
```

## Tablo yapısı

| Sayfa | Sütunlar |
|---|---|
| FutbolcuBilgileri | Forma No · İsim Soyisim · Pozisyon · Doğum Tarihi · Piyasa Değeri · Takım · Lig |
| Kullanicilar | KullaniciAdi · Sifre (hash) · Tarih · Tip (Ogrenci / Tahta / Misafir) |
| Skorlar | Tarih · Oyun · Kullanici · Tip · Puan · Mod · Detay (JSON) |
| Odalar | 1v1 odaları (48 saatten eski odalar kendiliğinden silinir) |

## Neler değişti

- **Tek giriş:** Bir kez giriş yapınca 9 oyunun hepsinde geçerli (30 gün hatırlanır). Sunucu imzalı bir oturum anahtarı kullanır; tarayıcıda başka bir ad yazarak başkası adına skor kaydedilemez.
- **Şifreler hash'li**, 8 hatalı denemeden sonra o hesap 15 dakika kilitlenir.
- **Puanı sunucu hesaplar** ve imkânsız değerleri reddeder (ör. 3-2-1'de 300'den fazla, Grid'de 3'ten fazla kalan hak).
- **Aylık liderlik düzeldi:** Eskiden tüm zamanların rekorunu geçmeyen skor hiç yazılmıyordu, bu yüzden "Bu Ay" tablosu boş kalıyordu. Artık bu ayın rekorunu geçen skor yazılıyor.
- **Misafirler oynayabilir ama skor kaydedemez.** 1v1 düello için giriş gerekir.
- **1v1:** Doğru tahminin puanını (kalan süre) artık sunucu hesaplıyor, her oyuncu round başına bir kez tahmin edebiliyor ve maç skoru odanın kendi kaydından alınıyor (iki kez kaydedilemez).
- Kullanıcı adları liderlik tablosunda sunucuda maskeleniyor (A**** Y*****); TAHTA hesapları açık görünüyor.
- Eski 3 tablodaki skorlar yeni Skorlar sayfasına taşındı; eski tablolar yedek olarak duruyor.

## Dosyalar

```
index.html              ana sayfa (menü + 6 oyunun ekranları + 3-2-1 ekranları)
css/futbol.css          Kimlik & Değer oyunları
css/ucikibir.css        3-2-1 (#oyun-321 altında, diğerlerine karışmaz)
js/config.js            API adresi
js/ortak/arena.js       API, oturum, skor kaydı, eski kod uyum katmanı
js/kabuk.js             menü, giriş/kayıt, oyunlar arası geçiş
js/oyunlar/whoami.js    Who Am I? + Hangisi Değerli?
js/oyunlar/futbol4.js   Grid, Bütçe Avcısı, Bağlantı Zinciri, Hızlı Kimlik Avı
js/oyunlar/ucikibir.js  3-2-1, 1v1, 5-4-3-2-1 (ilk açılışta yüklenir)
veri/*.json             3-2-1 futbolcu veritabanı (ilk açılışta yüklenir)
backend/Code.gs         Apps Script (tabloya bağlı)
```

## Sonraki adım (Faz 2)

Who Am I'da hedef futbolcu, Hangisi Değerli'de değerler ve 3-2-1'de doğru/yanlış kararı hâlâ tarayıcıda. Meraklı bir öğrenci geliştirici araçlarıyla cevabı görebilir. Faz 2'de bunlar Wordle'daki gibi sunucuya taşınacak.
