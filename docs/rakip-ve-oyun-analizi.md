# Rakip ve kendi oyunumuzun analizi

Tarih: 12 Aralık 2026. Rakip: **5-a-Side Football Tycoon / Halı Saha Tycoon: İşletme** (aynı oyun, iki mağaza).

## 0. Özet

1. Rakibin 1 yıldızlarının neredeyse tamamı oyundan değil, **kapanmayan satın alma penceresinden** ve **parası ödenip çalışmayan çevrimdışı gelirden** geliyor. Oyuncular konuyu ve akıcılığı seviyor, sonra **yapacak şey kalmamasından** şikâyet ediyor.
2. Bizim oyunda sorun ters: yapacak çok şey var ama **oyuncu onlara ulaşamıyor**. Tribün, futbol okulu ve kulüp, iyi oynayan bir oyuncuda bile ortalama 52. günde açılıyor.
3. Yeni tesislerin çoğu **parasını çıkarmıyor**. Şubeler ise tam tersi, oyunun para dengesini kıracak kadar kârlı.
4. "Maç iptali" kartı 30 günde 12–15 kez geliyor. "Klasik döngü, klasik yanıtlar" hissinin en büyük ölçülebilir kaynağı bu.
5. Kaybedince her şey sıfırlanıyor. Rakipte her tur kalıcı bir şey bırakıyor.

## 1. Yöntem ve sınırlar

| Ne yapıldı | Kapsam |
|---|---|
| App Store yorumları | 164 ülke tarandı. Yazılı yorum yalnızca Türkiye'de var: **76** (biri İngilizce) |
| Google Play yorumları | Türkiye sayfasındaki **20** yorumun tamamı. 14 dil/ülke sayfasına daha bakıldı, yorum bulunamadı |
| Rakip mağaza sayfaları | Açıklama, sürüm notu, 10 ekran görüntüsü |
| Bizim oyun, arayüzden | Normal zorlukta 30 gün, yaklaşık 130 kart; ayrıca hazırlanmış bir 2. sezon kaydında şube, kulüp, turnuva, okul |
| Bizim oyun, motordan | Binlerce simülasyon günü: rütbe hızı, tesis/şube/kulüp/dükkân kârlılığı, fiyat, kart sıklığı |

**Sınırlar**
- **Rakip oyun oynanmadı.** App Store oyunu simülatöre kurulamıyor. Rakiple ilgili her şey yorumlardan ve mağaza sayfasından.
- 30 günlük oynayışı otomatik bir oyuncu yaptı (çoğunlukla kartın ilk seçeneği). "Eğlenceli mi" sorusuna cevap vermez; hata, tekrar ve ilerleme hızını gösterir.
- Simülasyon sayıları yaklaşıktır. Tesis ölçümünde hata payı günde ±330 ₺.
- Google Play'de üç yorum, geliştiriciyle aynı soyadı taşıyan hesaplardan aynı gün gelmiş. Yakın çevre olabilir, kesin değil; bu yüzden Play puanına temkinli bakılmalı.

## 2. Rakibin künyesi

| | App Store | Google Play |
|---|---|---|
| Puan | 4,5 (446 puanlama) | 4,8 (5 binden fazla indirme) |
| Yazılı yorum | 76 | 20 |
| Reklam | "Reklam yok" diyor | "Reklam içerir" |
| Uygulama içi alım | Patron Paketi (£4,99; yorumlarda 250 TL), altın paketleri | Ürün başına 0,99–31,99 $ |
| Dil | 10 dil | |

**İçerik:** 12 saha yükseltmesi, 6 personel rolü, 10 konum ve stadyumlar, sponsor panoları, haftalık lig (16 tesis), mini oyunlar (penaltı, frikik, top sektirme, çim biçme, kar küreme), devret-yeniden başla sistemi (kalıcı kupa, her biri %4 gelir), çevrimdışı gelir, günlük görev. Son sürümde kulüp: taraftar, kulüp tesisleri, antrenman, devre arası konuşması, nadir oyuncu pazarı.

## 3. Yorumların tek tek kodlanması (96 yorum)

Yıldızlar: App Store 48×5★, 8×4★, 4×3★, 4×2★, 12×1★. Google Play 17×5★, 2×4★, 1×1★. Bir yorum birden fazla konuya girebilir.

### Şikâyetler

| Konu | Yorum | Ne diyorlar | Bizim için anlamı |
|---|---|---|---|
| Kapanmayan teklif penceresi | **18** | Kapatınca anında geri geliyor, oyun oynanmıyor. 12 adet 1★'ın 10'u bu | Ödeme ekranı hiçbir zaman kendiliğinden açılmamalı |
| İçerik çabuk bitiyor, sade kalmış | **7** | "5 saatlik", "iki tur sonra her şey dolu" | Derinlik bizim kozumuz, ama ulaşılabilir olmalı |
| Fiyat ve para hırsı | **7** | 900 TL paket, "her şey altın istiyor" | Tek, makul, ne verdiği açık paket |
| Çevrimdışı gelir birikmiyor | **5** | 4'ü parasını ödemiş | Eklersek ilk günden kusursuz olmalı |
| Teknik | **5** | Eski telefonda kasma, sahalar arası geçişte takılma, menü seviyeleri yanlış, kapalı sahada yağmur, kayıt silinmesi | Performans testi ve kayıt yedeği şart |
| Oyuncu fiyatları şişiyor | **2** | Para arttıkça zayıf oyuncu da pahalanıyor | Bizde fiyat güce ve yaşa bağlı, doğru yoldayız |
| Günde 3 maç sınırı | **2** | Kulüp maçı bitince oyun bitiyor | Yapay sınır koyma |
| Bekleme süresi | **2** | "Oyundan soğudum" | Süre bekletme yok |
| Diğer | 1'er | Gelir birimi saniye/saat karışık; parayla alınan saha yeni turda gidiyor; ses efektleri kötü | Birim tutarlılığı, satın alınan şey kalıcı |

### İstekler

| İstek | Yorum |
|---|---|
| Daha çok saha, tesis, stadyum, çevre dekoru, kantin menüsü | 7 |
| Kendi takımı, kulüpleşme | 5 |
| Gerçek oyuncularla sıralama | 3 |
| Mini oyunlar (penaltı gibi), çim biçmenin gelişmesi | 2 |
| Oyuncuyu satış listesine koyma, oyuncu kiralama | 2 |
| Riskli kararlar (batma ya da büyük kazanç), bakım yapılmayınca gelirin düşmesi | 1, ama en ayrıntılı yorum |
| Teklif gelince oyunun durması | 1 |
| Oyun içi saat, sakin arka plan müziği, sosyal medya kanalı | 1'er |

### Övgüler

- **Sarıyor, bağımlılık yapıyor:** yaklaşık 17 yorum.
- **Konu:** halı saha işletme hayali, benzerlerinden farklı olması.
- **Geliştirici ilgisi:** 5 App Store yorumu. Google Play'de 20 yorumun hepsine cevap yazmış, çoğuna bir gün içinde.

**Dikkat çekici olan:** En ayrıntılı yorumun istediği şeyler (riskli seçim, bakımsız sahada gelirin düşmesi, oyun saati) bizde zaten var. Bir başkasının istediği "kart gelince oyun dursun" da öyle. Tanıtımda öne çıkarmamız gereken bunlar.

## 4. Bizim oyunun testi

### Sağlam çıkanlar

- 30 gün boyunca çökme, takılma ya da konsol hatası yok.
- Şube açma, kulüp kurma, lig maçı, transfer ekranı, cuma turnuva kartı, cumartesi turnuvası ve okul aidatı çalışıyor.
- Saha sahnesi bu bilgisayarda akıcı. **Gerçek ve eski bir telefonda denenmedi.**
- Çeşit iyi: 30 günde ortalama 80 farklı kart.

### 4.1 İlerleme: yeni içerik görünmüyor

İyi oynayan bot, Normal zorluk:

| Rütbe | Ulaşan | Ortalama gün | Açtığı |
|---|---|---|---|
| Kalfa | %100 | 7 | Çit, duş, kamera |
| Usta | %100 | 24 | Ses, otopark, çatı, ısıtma |
| Esnaf | %60 | **52** | Tribün, okul, dolayısıyla kulüp |
| Esnaf ağası | %28 | 80 | Fizyoterapi |

- Normalde botun %65'i 1. bölümü, yalnızca **%18'i** 2. bölümü geçiyor.
- Kaybeden oyuncu baştan başlıyor; rekor sayacı dışında hiçbir şey kalmıyor.
- Sonuç: 2–5. fazlarda yaptıklarımızı Normal oyuncuların büyük kısmı hiç görmüyor.

### 4.2 Tesislerin geri ödemesi

Hepsi orta bakımlı bir sahada, 28 günlük ölçüm. Net, işletme gideri düşülmüş.

| Tesis | Sv.1 maliyet | Günde net | Parasını çıkarma | Sv.3'e kadar toplam | Sonuç |
|---|---|---|---|---|---|
| Tribün | 90.000 | +1.275 | 71 gün | 480.000 | +3.363/gün, 143 gün |
| Futbol okulu | 35.000 | +703 | 50 gün | 175.000 | Sv.3 neredeyse getirisiz |
| Ses | 20.000 | +437 | 46 gün | 110.000 | Sv.3 getirisiz |
| Çit, duş | 18.000 / 24.000 | yaklaşık +180 | 95–140 gün | 98.000 / 129.000 | Hata payı içinde |
| Kamera, otopark | 15.000 / 45.000 | sıfır civarı ya da eksi | çıkarmıyor | 88.000 / 225.000 | Zarar |
| Çatı | 120.000 | **−667** | çıkarmıyor | 560.000 | −2.004/gün |
| Isıtma | 40.000 | eksi | çıkarmıyor | 200.000 | Zarar |
| Fizyoterapi | 60.000 | −361 | çıkarmıyor | 295.000 | Yalnızca kulübe yarar |

- On tesisin hepsini Sv.3 yapmak 2.360.000 ₺; getirisi en iyi fiyatta günde 1.500 ₺'nin altında.
- **Neden:** Akşam 5 maç saati var ve tesissiz de yaklaşık 4'ü doluyor. Talep artışının gidecek yeri yok, ama elektrik-su gideri her gün kesiliyor.
- Memnuniyet artıyor (67'den 93'e), fakat bunun para karşılığı zayıf.

### 4.3 Saha fiyatı gerçek bir karar değil

Aynı sahada günlük net: 2.500 ₺'de 2.615, 3.300 ₺'de 3.676, en üst sınır 4.200 ₺'de **4.698**. En iyi hamle fiyatı sona çekip unutmak.

### 4.4 Şubeler fazla kârlı

| Şube | Sv.1 net/gün | Sv.3 net/gün |
|---|---|---|
| Sanayi | 3.275 | 17.268 |
| Sahil | 6.068 | 27.129 |
| Merkez | 7.388 | 32.777 |

- Üçü Sv.3 olunca günde yaklaşık 77.000 ₺. 4. bölümün hedefi ise toplam 300.000 ₺: dört günde tamam.
- **Kuzen Yusuf tuzak seçenek:** kuruluş ücreti aynı, her semtte ve seviyede daha az kazandırıyor.
- Şube detayında oyuncunun verebileceği karar az: büyüt ya da bakım yap.

### 4.5 Kulüp

- Transfer yapan bot 160 günde ortalama 4. lige yaklaşıyor, %23'ü 3. Lig'e çıkıyor, kulüp günde ortalama 6.000 ₺ yiyor. Hiç transfer yapmayan Mahalle Ligi'nde kalıyor. Temel mantık sağlam.
- Maç izlenemiyor: sonuç tek satır. Rakipte dakika dakika anlatım var.
- İlk 11 seçimi, antrenman, taraftar, kiralama yok.
- **"Sat" düğmesi onay sormuyor**, yanlış dokunuşla oyuncu gidiyor.

### 4.6 Kartlar

- Günde 4–5 kart. En sık: maç iptali 15,2 · "haftaya vereyim" 7,5 · eksik oyuncu 6,9 · kapı müşterisi 6,1 · emanet 5,1 · memnun eski müşteri 4,9 (30 gün başına).
- Aynı olay iki ayrı kart: "Projektör patladı" ve "Projektör söndü".
- **Sahte seçimler:**
  - Şirket maçı: "Aylık anlaşma" her durumda "Kabul" kadar ya da daha fazla kazandırıyor.
  - Şube kartında "Fiyatı %10 kır": talebe hiç etki etmiyor, yalnızca kalıcı zarar.
- **Sözünü tutmayan kart:** "LED dönüşümü" 8.000 ₺ alıp "fatura da düştü" diyor, fatura düşmüyor. LED takılı sahada da geliyor.
- Şirketin "4 maçlık paketi" oynanmıyor, yalnızca para yazılıyor.

### 4.7 Hatalar ve metin

| Hata | Örnek |
|---|---|
| İlk senet günü üç yerde farklı | Günlük "3. gün", Kasa "4. gün", yardım "2 gün sonra". Doğrusu 4. gün |
| Türkçe ekler sabit yazılmış | "Sedan'in", "Onur'e", "Recep Usta'e", "86'e çıkar" |
| Özne ters | "2014 Dizel Sedan **aldığın** Yusuf Hoca" (o senden aldı) |
| Olmayan yere yönlendirme | "Bakım sekmesine bak" (öyle bir sekme yok) |
| Sınır aşımı | Kalite 102 |
| Para birimi karışık | Aynı satırda "-95.300 ₺" ve "-131,2 B ₺"; "B" milyar sanılabilir |
| Üst üste binme | Protesto penceresi sezon sonu ekranının, uçan para ve bildirimler açık panelin üstünde |
| Yanıltıcı düğme | Biten oyunda da "Kaldığın yerden devam" yazıyor |
| Yardım eski | Tesis, şube, kulüp, turnuva anlatılmıyor |

### 4.8 Rakipte olup bizde olmayanlar

Çevrimdışı gelir, bulut kaydı (bizde kayıt yalnızca o telefonda, yedeği yok), bildirim, kalıcı ilerleme, lig tablosu, müzik, birden çok dil, mağaza sürümü.

## 5. EKLENECEKLER

Emek: K = birkaç saat, O = bir-iki gün, B = birkaç gün.

| # | Ne | Neden | Emek | Öncelik |
|---|---|---|---|---|
| E1 | **Kalıcı usta defteri:** kaybetsen de, bitirsen de puan kalır; yeni oyunda küçük kalıcı avantaj alınır | Kayıp her şeyi siliyor; rakibin bağlayıcı sistemi bu | O | 1 |
| E2 | **Gündüz maç saatleri:** tesis aldıkça 16, 17, 18 saatleri ve ikinci saha açılır | Tesislerin artırdığı talebin gidecek yeri olur; 4.2'yi kökten çözer | O | 1 |
| E3 | **Tesis kartında "günde yaklaşık +X ₺"** | Oyuncu neden aldığını bilsin; rakip her satırda yazıyor | K | 1 |
| E4 | **5. ve 6. bölüm:** "Zincir kur" (3 şube), "Kupayı getir" (3. Lig) | Kariyer 300 binde bitiyor, yeni içerik hedefsiz kalıyor | K | 1 |
| E5 | **Canlı maç anlatımı:** dakika dakika olay, devre arası tek karar, 2x hız | Kulübün duygusu yok | O | 2 |
| E6 | **Penaltı mini oyunu** (kulüp maçında ve turnuvada) | Doğrudan istek; tezgâh mini oyunumuzun yanına oturur | O | 2 |
| E7 | **Kayıt yedeği:** kodla dışa ve içe aktarma, sonra bulut | Rakipte kayıt kaybı 1★ getirmiş | K | 2 |
| E8 | **Satış listesi ve kiralık oyuncu:** listeye koy, bekle, teklif gelsin; ya da hemen düşük fiyata sat | Doğrudan istek, pazarlık sistemimize uyar | O | 2 |
| E9 | **Kantin menüsü:** tost, gözleme, kumpir; maliyet, fiyat, stok | Doğrudan istek | O | 2 |
| E10 | **Dönüş özeti:** oyuna dönünce küçük, tavanlı bir birikim ve "sen yokken" notu | Alışkanlık; ama zaman duran bir oyunuz, ölçülü olmalı | O | 3 |
| E11 | Haftalık çarşı sıralaması (önce yapay rakiplerle) | Rekabet isteği; gerçek oyunculu hâli sunucu ister | O | 3 |
| E12 | Sakin arka plan müziği, ayrı ses ayarı | İstek | K | 3 |
| E13 | Semte göre sahne dekoru, stadyum görünümü | İstek | B | 3 |

## 6. ÇIKARILACAKLAR

| # | Ne | Neden |
|---|---|---|
| Ç1 | "Projektör söndü" kartı | "Projektör patladı" ile aynı; birleştirilecek |
| Ç2 | Şube kartındaki etkisiz fiyat kırma | Ya talebi artırsın ya kalksın |
| Ç3 | "LED dönüşümü" kartının bu hâli | Vaadi gerçek değil; gerçek indirim versin, LED varsa gelmesin |
| Ç4 | Tesislerin her gün kesilen sabit gideri (en azından Sv.1'de) | Yükselten oyuncuyu cezalandırıyor |
| Ç5 | İlk günlerde kilitli 7 tesis, kulüp ve şube kartının ana sayfada durması | Ulaşamadığı şey kalabalık yapıyor; "sıradaki" tek kilit gösterilsin |
| Ç6 | Panel açıkken uçan para ve bildirim | Düğmelerin üstünü kapatıyor |

**Hiç eklenmeyecekler** (rakibin yorumlarından ders): kendiliğinden açılan satın alma penceresi, bekleme süresi, "altın" gibi ikinci para birimi, günlük maç sınırı, oyuncunun parasıyla şişen fiyat.

## 7. GÜNCELLENECEKLER

| # | Ne | Nasıl | Emek | Öncelik |
|---|---|---|---|---|
| G1 | Maç iptali kartı | En çok 3–4 günde bir kart; geri kalanı tek satır bildirim ve "kural" (hep telefon et / hep kabul) | K | 1 |
| G2 | "Haftaya vereyim", eksik oyuncu, emanet | Bekleme süresi ve takımı tanıyan farklı metinler | O | 1 |
| G3 | Kilitler | Tribün ve okul Usta'ya (yaklaşık 24. gün), çit/duş/kamera ilk günden; kulüp 1. sezonda mümkün olsun | K | 1 |
| G4 | Tesis getirileri | Sv.1 için 12–20 gün, Sv.3 için 30–40 gün geri ödeme hedefi | O | 1 |
| G5 | Şube kârı | Sv.3 gelirini yaklaşık yarıya indir, geri ödeme 35–45 gün | K | 1 |
| G6 | Kuzen Yusuf | Kuruluşta %25 indirim ya da güven getirisi; gerçek bir tercih olsun | K | 2 |
| G7 | Şirket maçı | Aylık anlaşmaya gerçek bedel: 4 hafta gündüz saati dolu, reddederlerse müşteri gider | K | 2 |
| G8 | Saha fiyatı | Pahalı fiyat memnuniyeti ve sabit takımları zamanla düşürsün; en iyi nokta kaliteye göre kaysın | O | 2 |
| G9 | 2. bölüm zorluğu (Normal) | Geçme oranını %18'den %40 civarına getir | O | 2 |
| G10 | Türkçe ek üretici | Tek yardımcı fonksiyon, bütün metinlerde kullanılır | K | 1 |
| G11 | Para yazımı | Her yerde "131 bin ₺", "3,1 milyon ₺" | K | 1 |
| G12 | 4.7'deki diğer hatalar | Senet günü, "aldığın", sekme adı, Kalite sınırı, katmanlar, "devam" düğmesi, "Sat" onayı | K | 1 |
| G13 | Yardım ve dayının defteri | Tesis, şube, kulüp adımları | K | 2 |
| G14 | Lastik ticareti | Toptan fiyat hiçbir gün satış fiyatını geçmiyor, beklemenin anlamı az; arada zararlı günler olsun | K | 3 |
| G15 | Kulüp ekranı | Sahada dizilişle ilk 11, oyuncu kartları | O | 3 |

## 8. Önerilen sıra

1. **Paket 1 – Onarım ve adalet:** G1, G3, G5, G10, G11, G12, E3, Ç1–Ç3, Ç6. Hatalar biter, içerik görünür olur.
2. **Paket 2 – Anlamlı büyüme:** E1, E2, E4, G2, G4, G9, Ç4, Ç5. Tesis almak ve yeniden başlamak keyifli olur.
3. **Paket 3 – Kulüp gecesi:** E5, E6, E8, G15.
4. **Paket 4 – Mağaza hazırlığı:** E7, E9, E12, eski telefonda performans, tek ve sade Patron Paketi.

**Konumlandırma:** Rakip "telefonun cebindeyken kazanan" sakin bir oyun. Biz "senedin yaklaşırken karar veren" oyunuz. Onu taklit etmek yerine karar, pazarlık ve hikâyeyi öne çıkarıp eksik olan kalıcı ilerleme ve maç heyecanını tamamlamalıyız.
