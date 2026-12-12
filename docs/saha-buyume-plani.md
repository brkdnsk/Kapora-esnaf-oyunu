# Halı saha büyüme planı

> **Durum (12 Aralık 2026):** Altı fazın hepsi ilk sürüm olarak uygulandı ve yayında. Sonraki adım gerçek oyuncu testiyle sayıları ayarlamak.

## Bugünkü durum ve sorun

- **Tesis:** zemin, ışık, soyunma ve kantin var. Her birinin tek bir yükseltmesi (Sv.2) ve bakım düğmesi var. Satın alınıp açılan, büyüdükçe genişleyen bir tesis yok.
- **Saha sahnesi:** CSS ile çizilmiş düz bir saha. Gündüz bomboş, maç olurken 10 nokta ve bir top dolaşıyor. Aldığın hiçbir şey sahnede görünmüyor.
- **Ana sayfa:** dayının defteri, günün işleri, "son olaylar" listesi, slot listesi, fiyat ayarı ve tesis kartı alt alta dizili. Okunacak yazı çok, bakılacak şey az.
- **Yan işler:** kahvehane, oto yıkama ve lastikçi aynı kalıpta: aç, bakım yap, büyüt. Kendilerine özgü bir mekaniği yok.
- **Büyüme:** tek saha, takım yok, lig yok. Sezon 30 gün; kazanınca bir sonraki sezona geçiliyor ama oyun aynı kalıyor.

## Hedef

Halı saha, adım adım büyüyen bir spor tesisi olsun. Satın aldığın her şey sahnede görünsün ve
oyunda bir işe yarasın. Bir yerden sonra şube aç, takım kur, ligde yüksel. Ana sayfa okunan değil
bakılan bir ekran olsun.

Tasarım, türün bilinen mekaniklerini (tesis kilidi açma, seviye, şube, lig) kullanır;
hiçbir oyunun adını, çizimini ya da arayüzünü kopyalamaz.

---

## Faz 1: Canlı saha ve sade ana sayfa

**Sahne** (ana sayfanın tepesinde, ekranın yaklaşık yarısı):
- Sahaya hafif yukarıdan bakış: zemin, çizgiler, kale fileleri.
- **Gündüz:** sahacı fırçalıyor, kantinci kasada; boş saatte iki çocuk top sektiriyor.
- **Maç:** iki renkte 10 oyuncu koşuyor, top gidip geliyor; gol olunca file sallanıyor ve kısa bir "GOL" yazısı çıkıyor.
- **Gece:** projektörler yanıyor ve sahaya sıcak altın hale düşüyor (sanat yönündeki imza detay).
- **Satın alınan her tesis sahnede belirir:** çit, kamera, tribün, otopark, çatı gibi (Faz 2).
- Sahnede bir şeye dokununca o tesisin kartı açılır.

**Sade ana sayfa:**
- **"Son olaylar":** liste yerine sahnenin altında tek satırlık, kayan bir haber bandı.
- **Bu akşamın maçları:** 5 satırlık liste yerine 19:00–24:00 arasını gösteren yatay bir zaman şeridi. Her saat bir kutu; boş, dolu ya da oynanıyor olduğu renginden okunur.
- **Saatlik ücret ve rezervasyon ayarı:** "Saha ayarları" alt panelinde, dişli düğmesiyle açılır.
- **Dayının defteri:** ilk günden sonra tek satırlık bir ipucu bandına iner.
- **Açıklamalar:** uzun açıklama notları kalkar, yerlerini ikon ve sayı alır.

## Faz 2: Tesis ağacı (kilidi aç, satın al, yükselt)

Her tesisin üç seviyesi var. Bir sonraki tesis rütbe ya da önceki tesislerle açılır.

| Tesis | Ne işe yarar | Ne zaman açılır |
|---|---|---|
| Zemin (var) | Talebin temeli; yıpranınca sakatlık olayları başlar | Baştan |
| Projektör (var) | Gece maçları; LED olunca elektrik düşer, Sv.3'te turnuva ışığı | Baştan |
| Kantin (var) | Maç başına ciro | Baştan |
| Soyunma odası (var) | Memnuniyet, denetim | Baştan |
| **Çit ve file** | Komşuya top kaçma ve cam kırılma olayları biter | Kalfa |
| **Duş ve sıcak su** | Memnuniyet artar; kışın sıcak su yoksa takımlar şikâyet eder | Kalfa |
| **Güvenlik kamerası** | Hırsızlık ve kavga kartlarında "kayda bak" seçeneği gelir, para kaybı azalır | Kalfa |
| **Ses sistemi** | Maç müziği ve anons; memnuniyet ve kantin cirosu artar | Usta |
| **Otopark** | Akşam talebi artar; "araba park edemedim" iptalleri biter | Usta |
| **Kapalı çatı** | Yağmurda maç iptal olmaz; Sv.2'de yazlık-kışlık kullanım | Usta |
| **Isıtma** | Soğuk günlerde talep düşmez | Kapalı çatıdan sonra |
| **Tribün** | İzleyici gelir, kantin cirosu katlanır; turnuva düzenlenebilir | Esnaf |
| **Futbol okulu** | Gündüz boş saatlerde çocuk antrenmanı; aylık aidat geliri | Esnaf |
| **Fizyoterapi odası** | Sakatlık olayları hafifler; takım kurulunca oyuncular çabuk iyileşir | Esnaf ağası |

- Her tesisin kendi bakım ihtiyacı ve yıpranması var. Bakım tek düğme: "Hepsine bakım" ya da tesise dokunup "Bakım".
- Yeni tesislerin her biri yeni olay kartları da getirir: kamera kaydı, çatıya kar yükü, okul veli toplantısı gibi.

## Faz 3: Gündüz boş saatler

Bugün saha 09:00–18:00 arası boş ve para kazandırmıyor.
- **Futbol okulu** (tesis): hafta içi 16:00–18:00, öğrenci sayısı ve aidat. Antrenör tutulur.
- **Kurumsal kiralama:** şirketler öğle arası maç ister, telefon kartı olarak gelir.
- **Hafta sonu turnuvası** (tribün ve projektör Sv.3 ister): katılım ücreti, kantin patlaması, ödül.

## Faz 4: Şubeler

- 2. sezondan sonra (ya da Esnaf rütbesinde) **2. şube** açılabilir: semt seç (Merkez, Sanayi, Sahil). Her semtin kirası ve talebi farklı.
- Şubeyi bir **müdür** (personel) yönetir. Her gün detaylı oynanmaz: gün sonunda ciro ve sorunlar özetlenir. Ara sıra o şubeden olay kartı gelir.
- Şubenin kendi tesis seviyeleri var (sadeleştirilmiş: zemin, ışık, soyunma, kantin).
- Ekranın üstünde şube seçici: "Ana saha / Sanayi şubesi".

## Faz 5: Takım ve lig

- Tribün ve fizyoterapi açılınca **kendi takımını kur**: isim ve forma rengi seçilir.
- **En alt lig** (Mahalle Ligi) ile başlanır; 8 takım, haftada bir maç.
- **Oyuncular:** her birinin gücü, yaşı, maaşı ve morali var. Kadro 11 kişi artı yedekler.
- **Transfer:** serbest oyuncu listesi, pazarlık (mevcut pazarlık sistemi kullanılır), satış ve kiralık.
- **Maç günü:** kısa bir maç ekranı. Kadro ve taktik seçilir (savunma, dengeli, hücum), maç 30 saniyede özetlenir, goller sahnede oynanır.
- **Gelir ve gider:** bilet (tribün), sponsor ve ödül gelir; maaş ve transfer gider.
- **Sezon sonu:** ilk 2 takım üst lige çıkar. Mahalle → İlçe → Amatör Süper → Bölgesel → 3. Lig.

## Faz 6: Yan işleri derinleştirme

Her işin kendi küçük mekaniği ve 3 yükseltmesi olur, sahnede de görünür.
- **Kahvehane:**
  - Maç yayını: büyük maç günü dolar.
  - Okey turnuvası: hafta sonu.
  - Yükseltmeler: dev ekran, bahçe, nargile köşesi.
- **Oto yıkama:**
  - Paket seçimi: iç-dış, cila, detaylı temizlik.
  - Kuyruk yönetimi.
  - Yükseltmeler: köpük makinesi, kapalı alan, abonelik kartı.
  - Galerideki araçları yıkayınca satış fiyatı artar.
- **Lastikçi:**
  - Mevsim geçişinde kışlık lastik kampanyası.
  - Stok alımı: ucuzken alıp sezonda satma.
  - Yükseltmeler: balans makinesi, lift, yağ değişim ünitesi.
  - Galerinin araç tamirlerine indirim yapar.
- **Yeni işler (sonra):**
  - Spor malzemeleri dükkânı (sahaya ve takıma bağlı).
  - Büfe-dürümcü (gece maçlarına bağlı).

---

## Sıra ve ölçek önerisi

- **Faz 1 ve 2 birlikte, ilk iş.** "Bomboş saha" ve "boğucu yazı" şikâyetlerini doğrudan çözer. Satın alınan tesisin sahnede görünmesi oyunun en büyük eksiği.
- **Sonra Faz 6 ve Faz 3.** Mevcut 30 günlük sezonun içinde oynanır ve oyunu zenginleştirir.
- **En son Faz 4 ve 5.** 2. sezondan sonra açılır, böylece ilk sezonun "senetleri çevir, batma" gerilimi bozulmaz. Takım ve lig en büyük iş; tek başına birkaç oturum sürer.
- **Denge:** her fazdan sonra bot simülasyonları çalıştırılır. Yeni gelir kaynakları ilk sezonu çocuk oyuncağına çevirmemeli.
