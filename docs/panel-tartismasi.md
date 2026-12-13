# Panel: Halı saha temel mi olsun, ne eklenip ne silinsin?

Tarih: 14 Aralık 2026.

> **Durum (14 Aralık 2026):** A listesi yayında. Galeri 3. gün açılıyor; borsa/altın yerine Dayının kasası;
> dükkânlar tek kartta, bakım otomatik; gündelik dert kartları ~13'ten ~5'e indi; düdük/top/file/tribün sesleri.
>
> B listesi uygulandı (yerelde, yayında değil): 12 mahalle takımı (kaptan, huy, sadakat), Saha'da "Lig" sekmesi ile
> 6 takımlı Mahalle Ligi, galeri–saha bağları (kaptan alıcı, maç sonu satıcı, şirket takımı) ve her bölüme bir mevsim.
> Denge: bot (usta) Normal 1. bölüm ~%70–76, 2. bölüm %49; Zor ~%31–35. B listesi de yayında.
>
> C listesi uygulandı (yerelde, yayında değil): ana tesise ikinci saha ve kapalı saha (Kompleks sekmesi, sahnede görünür),
> sonsuz mod (haftalık 3 hedef, her 30 günde yeni mevsim ve senet; bot Normal'de ~177 gün dayanıyor),
> forma/bayrak/pankart/arma editörü ve haftada 3 tam gün için haftalık sandık (23 kozmetik süs, cihazda kalır).

> **Önemli:** Bu panel gerçek kişilerle yapılmadı. 20 oyuncu ve 20 geliştiricinin bakış açısını
> rol olarak canlandırdım. Kişiler uydurma, ama argümanlar oyunun bugünkü koduna,
> simülasyon ölçümlerine ve rakip oyunun 96 mağaza yorumuna dayanıyor
> (bkz. `rakip-ve-oyun-analizi.md`). Gerçek oyuncu testinin yerini tutmaz.

---

## 0. Kısa karar

1. **Evet, halı saha temel olsun.** Oy: 31 evet, 9 hayır. Ama "galeriyi silelim" diyen yalnızca 4 kişi çıktı.
2. **Formül: "Saha gövde, esnaflık ruh."** Ana ekran, ilerleme ve uzun vadeli hedefler halı sahanın etrafında döner.
   Galeri silinmez; oyunun **pazarlık oyunu** ve **para kaynağı** olarak kalır, ikinci ekrana iner.
3. Gerekçe: Halı saha zaten oyunun ekonomisini taşıyor (ölçüm aşağıda), ama oyunu
   rakipten ayıran şey pazarlık, senet, çarşı ve Türk esnaf mizahı. Saf bir halı saha
   tycoon'u, 4,5 yıldızlı rakibin daha zayıf bir kopyası olurdu.
4. **Silinecek ya da gömülecekler:** borsa, altın, hayat kartlarının çoğu, ayrı ayrı kahvehane/yıkama/lastikçi yönetimi.
5. **Eklenecek en önemli üç şey:** haftalık amatör lig (sahanın kendi takımları ve fikstürü), sahanın görsel olarak büyümesi (ilk saha → 3 sahalı kompleks), ve oyunu bitirmeyen "sonsuz mod".

---

## 1. Panel

### Oyuncular (20)

| # | Kim | Ne oynar |
|---|---|---|
| O1 | Mert, 24 | Football Manager, halı sahada haftada iki maç |
| O2 | Elif, 31 | Mobil tycoon (Idle Miner, Cafe tarzı), günde 15 dk |
| O3 | Kerem, 19 | Rakip oyunun (Halı Saha Tycoon) 6 aylık oyuncusu |
| O4 | Hakan, 42 | Galerici; "Car For Sale" ve "Car Mechanic Simulator" oynamış |
| O5 | Zeynep, 27 | Hikâye seven, "Reigns", "Papers, Please" |
| O6 | Burak, 35 | Strateji, "Rimworld", "Frostpunk" |
| O7 | Cem, 22 | Rekabetçi; sıralama, lig, liderlik tablosu |
| O8 | Ayşe, 45 | Kelime/bulmaca oyuncusu, ilk kez tycoon |
| O9 | Onur, 29 | Rakip oyunu bırakmış ("yapacak şey kalmadı") |
| O10 | Selin, 33 | Toplu taşımada oynar, tek elle, sessiz |
| O11 | Emre, 17 | Lise, futbol tutkunu, YouTube oyun videoları izler |
| O12 | Kaan, 38 | Esnaf (kahvehane işletiyor), oyundaki mizahı test ediyor |
| O13 | Deniz, 26 | Speedrunner, sayıları kurcalar, bozuk dengeyi bulur |
| O14 | Gül, 50 | Yeğeninin önerisiyle başladı, Türkçe metne dikkat eder |
| O15 | Tolga, 30 | Menajerlik + kart oyunları (Football Chairman) |
| O16 | İrem, 23 | Estetik odaklı, "oyun güzel görünmezse silerim" |
| O17 | Serkan, 40 | Gerçek halı saha işletmecisi |
| O18 | Barış, 28 | Uzun oturum, hafta sonu 3 saat |
| O19 | Nazlı, 21 | Kozmetik, kişiselleştirme, renk/forma |
| O20 | Volkan, 36 | Ödeme yapan oyuncu; mobil oyunlara ayda 300–500 TL |

### Geliştiriciler (20)

| # | Kim | Uzmanlık |
|---|---|---|
| G1 | Ayla | Oyun yönetmeni, 12 yıl, iki tycoon yayınlamış |
| G2 | Murat | Ekonomi tasarımcısı (sink/source dengesi) |
| G3 | Pınar | UX, mobil ilk 10 dakika (FTUE) |
| G4 | Kenan | Canlı operasyon (LiveOps), etkinlik takvimi |
| G5 | Sinan | Gelir modeli, reklam ve satın alma |
| G6 | Ece | Anlatı tasarımı, kart/olay yazımı |
| G7 | Tarık | Sistem tasarımı, çekirdek döngü |
| G8 | Defne | Veri analizi, elde tutma (D1/D7/D30) |
| G9 | Ozan | Sanat yönetmeni, 2D mobil |
| G10 | Levent | Spor oyunları (maç motoru) |
| G11 | Seda | Erişilebilirlik ve yerelleştirme |
| G12 | Can | Teknik lider, PWA ve performans |
| G13 | Berk | Seviye/ilerleme tasarımı |
| G14 | Melis | Ses tasarımı |
| G15 | Umut | Rekabetçi sistemler, lig ve eşleştirme |
| G16 | İlker | Bağımsız geliştirici, tek kişilik ekip deneyimi |
| G17 | Nilay | Topluluk yönetimi, mağaza yorumları |
| G18 | Arda | Prototipleme, "neyi kesmeli" uzmanı |
| G19 | Esra | Oyun içi eğitim ve yardım metinleri |
| G20 | Bora | Mağaza optimizasyonu (ASO), ikon, ekran görüntüsü |

---

## 2. Masaya konan veri

Panelden önce oyunun motorunda ölçtüm: normal zorluk, iyi oynayan oyuncu, 40 oyun, ilk 30 gün.

| Kalem | 30 günde net nakit |
|---|---|
| **Halı saha (maç ücreti)** | **+69 bin** |
| Kantin | +19 bin |
| Yan gelir (tesis hizmetleri vb.) | +6 bin |
| **Galeri (satış − alış)** | **≈ 0** (−1 bin) |
| Senet ödemeleri | −125 bin |
| Kira | −28 bin |

Brüt cirodaki payı: galeri %66, saha %12. Yani **galeri cironun çoğunu yapıyor ama
kasaya neredeyse para bırakmıyor**: satılan arabanın parası yenisine gidiyor, kâr stokta duruyor.
Senedi ödeyen, ayakta tutan şey **halı saha ve kantin**. 2. sezonda sahanın brüt payı %19'a,
dükkânlarınki %10'a çıkıyor.

> Sınır: Stoktaki arabaların değeri bu tabloda yok; botun alım-satım tarzı gerçek oyuncudan farklı.

**G2 (Murat):** "Bu tablo tartışmanın yarısını bitiriyor. Oyuncu farkında olmasa da oyun zaten bir halı saha oyunu. Galeri bir sermaye döndürme makinesi."

---

## 3. Birinci oturum: Halı saha temel mi olsun?

### Evet diyenler

- **O1 (Mert):** "Halı saha herkesin hayatında var. Perşembe 21:00 maçını, gelmeyen kaleciyi, kantinde tostu herkes bilir. Galeri öyle değil."
- **O17 (Serkan, gerçek işletmeci):** "Işık faturası, kapora, son dakika iptali, şirket maçı... Bunlar gerçek. Oyun bunları doğru yakalamış. Sadece bizde en büyük dert **sezon**: kışın çatı yoksa iş biter. Oyunda ara sıra yağmur var ama mevsim yok."
- **G7 (Tarık):** "Bir tycoon'un merkezinde **büyüyen tek bir yer** olmalı. Şu an iki ana ekran (Saha, Galeri) aynı ağırlıkta, oyuncu hangisinin 'benim işim' olduğunu bilmiyor."
- **G9 (Ozan):** "Sahnede görünen tek büyüyen şey saha. Galeri bir liste. Görsel büyüme için zemin zaten sahada."
- **G8 (Defne):** "Elde tutmayı geri dönme sebebi taşır. 'Bu akşam 21:00 dolu mu' sorusu, 'galeride araba var mı' sorusundan çok daha güçlü bir geri dönme sebebi."
- **G15 (Umut):** "Lig, fikstür, kupa, takım... Rekabet katmanı halı sahaya doğal oturuyor. Galeriye lig koyamazsın."
- **O11 (Emre):** "Ben arabadan anlamam. Futbol kısmı için indirdim."

### Hayır ya da "dikkat" diyenler

- **O4 (Hakan, galerici):** "Pazarlık kısmı bu oyunun en iyi yeri. Müşteri 'son fiyat' diyor, sen bir tur daha zorluyorsun, adam kalkıp gidiyor... Bunu başka oyunda görmedim."
- **O12 (Kaan, esnaf):** "Oyunun adı 'Esnaf'. Senet, çarşı, dayının defteri, veresiye... Bu dünya galeriyle kuruluyor. Saf halı saha yaparsanız oyunun kişiliği gider."
- **G1 (Ayla):** "Rakip zaten halı saha tycoon'u ve 4,5 yıldızda. Onunla aynı oyunu yapıp ondan iyi olmak çok zor. Bizi ayıran şey **pazarlık ve esnaf hikâyesi**. Temeli değiştirin ama kimliği atmayın."
- **G5 (Sinan):** "Mağazada 'Halı Saha Tycoon' arayan oyuncu bize de gelir; bu iyi. Ama ekran görüntüleri rakiple aynıysa neden bizi indirsin?"
- **O5 (Zeynep):** "Ben kartlar ve hikâyeler için oynuyorum. Futbol ikinci planda."

### Uzlaşma

**G18 (Arda)** önerdi, oylandı:

> **"Saha gövde, esnaflık ruh."**
> - Ana ekran, rütbe, bölüm hedefleri, büyüme ve rekabet halı sahada.
> - Galeri ayrı bir "işletme" değil, **çarşıdaki pazarlık masası** olur. Kasaya sermaye kazandırır, sahaya yatırılacak parayı sağlar.
> - Senet, çarşı, dayı, mizah tüm oyunda kalır.

**Oy: 31 evet, 5 "galeri eşit kalsın", 4 "galeriyi tamamen silin".**

Galeriyi silmek isteyenler: O1, O11, G15, G18. Eşit kalsın diyenler: O4, O5, O12, G1, G6.

---

## 4. İkinci oturum: Neler iyi?

Panelin büyük çoğunluğunun (en az 30 kişi) "bunu koruyun" dediği şeyler:

| İyi özellik | Kim ne dedi |
|---|---|
| **Pazarlık** (müşteri tipleri, sabır, son teklif) | O4: "Oyunun en özgün parçası." G7: "Gerçek beceri isteyen tek mekanik." |
| **Senet baskısı ve bölüm hedefleri** | G13: "Oyuncunun önünde hep bir tarih var. Tycoon'larda nadir olan gerilim bu." |
| **Canlı maç, devre arası, penaltı** | O1, O11, O15: "Kulüp gecesi oyunun en heyecanlı anı." G10: "Dakika anlatımı ucuz ama etkili." |
| **Türkçe dil ve mizah** | O12, O14: "Kartlar gerçek esnaf gibi konuşuyor." G11: "Ekler artık doğru, bu güven verir." |
| **Çevrimdışı çalışma, reklamsız** | O10, G12: "Rakibin 1 yıldızlarının yarısı satın alma penceresinden. Bizde yok." |
| **Sahnede görünen tesisler** | O16, G9: "Aldığın şeyi görmek tycoon'un temel zevki." |
| **Usta defteri (kalıcı ilerleme)** | O9: "Kaybedince boşa gitmiyor, bu yüzden tekrar başladım." |
| **Kayıt kodu** | O10, O18: "Telefon değiştirince oyunu kaybetmemek önemli." |

---

## 5. Üçüncü oturum: Neler kötü?

| Kötü / zayıf | Kim ne dedi |
|---|---|
| **İki ana ekran, odak yok** | G3: "İlk 10 dakikada oyuncu iki ayrı oyun öğreniyor: saha ve galeri. Birini öğret, ötekini aç." |
| **Fazla sistem** | G18: "17 sistem var: borsa, altın, hayat, 3 dükkân, şube, kulüp, okul, turnuva, kantin menüsü, çarşı... Tek kişilik ekip için hepsini derin yapmak imkânsız. Yarısı sığ kalıyor." G16: "Az ama derin her zaman kazanır." |
| **Borsa ve altın** | O17: "Halı sahacı borsa oynamaz." G2: "Ekonomiye tesadüf ekliyor, karar eklemiyor." |
| **Hayat kartları (sevgili, aile)** | O5 seviyor ama G6: "İşle bağı zayıf. Kart sayısını artırıyor, kart yorgunluğunu büyütüyor." |
| **3 dükkân aynı kalıpta** | Faz planında da yazdığı gibi: aç, bakım yap, büyüt. G7: "Üçü aynı mekanik, üç farklı isim." |
| **Mevsim yok** (yalnız ara sıra yağmurlu gece var) | O17: "Halı sahada yaz-kış farkı her şey." G4: "Mevsim, canlı operasyonun bedava takvimi." |
| **Sezon sonunda oyun bitiyor** | O9, O18: "6. bölümden sonra ne olacak?" G8: "Bitiş ekranı = uygulamayı silme ekranı." |
| **Saha tek** | O3: "Rakipte 10 konum, stadyum var. Burada büyüme şubelerle oluyor ama şube bir menü, görmüyorum." |
| **Rekabet hissi zayıf** | O7: "Çarşı sıralaması güzel başlangıç ama rakipler isim, yüz yok. Lig istiyorum." |
| **Ses ve his** | G14: "Bugün 6 sentez efekt var (para, harcama, kart, dokunma, kazanma, kötü haber). Düdük, top, file, tribün sesi yok." |

---

## 6. Dördüncü oturum: Ne eklensin, ne silinsin?

Her öneri oylandı. Sadece 25 ve üstü oy alanlar listede.

### SİLİNSİN / GÖMÜLSÜN

| # | Madde | Oy | Not |
|---|---|---|---|
| S1 | **Borsa ve altını kaldır** | 33 | Yerine: "Dayıya faizle borç ver / dayıdan borç al" gibi esnafça tek bir finans kararı (G2). |
| S2 | **Hayat kartlarını %70 azalt**, kalanları işe bağla | 28 | Örnek: "Kardeşin düğün yapıyor, sahayı cumartesi kapatır mısın?" Hayat var ama karar sahayla ilgili (G6). |
| S3 | **Kahvehane / yıkama / lastikçiyi tek "Çarşı dükkânları" ekranına indir** | 27 | Ayrı ayrı bakım ve büyütme yerine tek kart: "Dükkânlar bugün +X". Kahvehane sahanın kantinine, lastikçi galeriye bağlı bonus olarak kalır (G18, G16). |
| S4 | **Galeriyi ana sekmeden ikinci plana al** | 31 | Alt menüde "Çarşı" sekmesi içinde "Galeri / Pazarlık masası". |

### EKLENSİN

| # | Madde | Oy | Not |
|---|---|---|---|
| E1 | **Haftalık amatör lig** | 36 | Sahanın kendi ligi: 8 takım (Kasap Gücü, Taksiciler, Muhasebe FC...). Fikstür sahada oynanır, oyuncu kira + bilet alır. Şampiyonluk kupası sahne rafında durur. G15: "Bütün sistemleri birleştiren yapıştırıcı bu." |
| E2 | **Sahanın görsel büyümesi** | 35 | 1 saha → 2. saha (yan yana) → kapalı saha → 3 sahalı kompleks. Şube menüsünün yerine ya da yanında, **aynı sahnede genişleme**. O3, O16, G9. |
| E3 | **Mevsimler** | 32 | 30 günlük sezon = bir mevsim. Kış: talep düşer, çatı/ısıtma altın değerinde. Yaz: gece maçları patlar, sulama gider. Ramazan: sahur sonrası maçlar (O12, O17). |
| E4 | **Sonsuz mod** | 31 | 6. bölümden sonra hedefsiz devam, haftalık lig ve kupa sürer. Bitiş ekranı yerine "Yeni bölüm: ?" (O9, G8). |
| E5 | **Takımların yüzü ve hafızası** | 29 | Sahayı kiralayan 10–12 düzenli takım. Her birinin kaptanı, huyu, sadakati var. "Kasap Gücü 3 haftadır gelmiyor" gibi kartlar rastgele değil, **ilişkiden** çıkar (G6, O5). |
| E6 | **Galeri ile saha arasında bağ** | 28 | Örnek: Takım kaptanı araba almak ister (pazarlık), maç sonrası oyuncu arabasını satmak ister, kulüp otobüsü galeriden alınır (G7, O4). |
| E7 | **Ses paketi** | 27 | Düdük, top sesi, file, tribün uğultusu, kantin tezgâhı. Hafif mod'da kapalı (G14). |
| E8 | **Günlük tek görev + haftalık sandık** | 26 | Ödülü kozmetik ya da küçük bonus. Satın alma yok (G4, O2). |
| E9 | **Forma ve renk editörü** | 25 | Kulüp forması, saha bayrakları, pankart yazısı (O19, O16). |

### OY ALAMAYANLAR (yapılmasın)

| Öneri | Neden reddedildi |
|---|---|
| Çevrimiçi çok oyunculu | G12, G16: Sunucu ister, tek kişilik ekip için yük. Yerine sahte rakiplerle lig. |
| Reklamla ödül | O10, O20, G17: "Reklamsız" rakipten ayrılma noktası. |
| Gerçek kulüp/oyuncu adları | G5: Telif riski. |
| Galeriyi tamamen silmek | 4 oy. Kimlik kaybı. |
| Enerji/bekleme süresi sistemi | G8, O18: Kısa vadede para, uzun vadede yorum puanı kaybı. |

---

## 7. Kapanış: Oyunu mükemmelleştirmek için maddeler

Panelin son oturumda sıraladığı iş listesi. Etki/emek tahmini G18 ve G16'nın.

### A. Hemen (1–2 hafta) — kimlik ve odak

1. **Ana ekranı sahaya sabitle.** İlk açılışta yalnız saha; galeri 3. günde "Dayın sana çarşıdaki galeriyi devretti" kartıyla açılsın. *(Etki yüksek, emek düşük)*
2. **Borsa ve altını kaldır**, yerine tek finans kararı: dayıdan borç / dayıya yatırım. *(Etki orta, emek düşük)*
3. **Hayat kartlarını azalt** ve kalanları sahaya/galeriye bağla. *(Etki orta, emek düşük)*
4. **Üç dükkânı tek "Çarşı" kartına indir.** Ayrı bakım düğmeleri kalksın. *(Etki orta, emek orta)*
5. **Ses paketi:** düdük, top, file, tribün. *(Etki orta, emek düşük)*

### B. Kısa vade (3–6 hafta) — sahanın kalbi

6. **Düzenli takımlar** (10–12 takım, kaptan, huy, sadakat). Rezervasyonlar ve kartlar bu takımlardan gelsin. *(Etki çok yüksek, emek orta)*
7. **Haftalık amatör lig** bu takımlarla; fikstür, puan tablosu, kupa. Kulüp ligiyle aynı ekranda. *(Etki çok yüksek, emek yüksek)*
8. **Galeri–saha bağları:** takım kaptanı müşteri olur, kulüp aracı, maç sonrası satış. *(Etki yüksek, emek orta)*
9. **Mevsimler:** her sezon bir mevsim, talep ve tesis değeri değişir. *(Etki yüksek, emek orta)*

### C. Orta vade (2–3 ay) — büyüme ve uzun ömür

10. **Görsel genişleme:** 2. saha, kapalı saha, kompleks; şube sistemi bununla birleşsin. *(Etki çok yüksek, emek yüksek)*
11. **Sonsuz mod** ve 6. bölüm sonrası haftalık hedefler. *(Etki yüksek, emek orta)*
12. **Forma/bayrak/pankart editörü.** *(Etki orta, emek orta)*
13. **Günlük görev + haftalık sandık** (kozmetik). *(Etki orta, emek düşük)*

### D. Mağaza (paralel)

14. **Mağaza konumu:** "Halı saha işletmeciliği + çarşı esnaflığı". Ekran görüntülerinin ilk üçü canlı maç, sahne, pazarlık (G20).
15. **Ücretli tek sürüm ya da tek "Destek paketi"**, reklamsız. PWA'da satın alma yok; mağazaya paketlenince (Capacitor/TWA) eklenebilir (G5).

### E. Ölçmeden karar verme

16. **Gerçek oyuncu testi:** 5–10 kişiye 30 gün oynatın. Bu panelin tahmini; özellikle "galeri ikinci plana insin" kararı gerçek oyuncu verisiyle doğrulanmalı (G8, G17).

---

## 8. Panelin son sözleri

- **G1 (Ayla):** "Saha bu oyunun bedeni, pazarlık kalbi. Bedeni büyütün, kalbi korumak için ikinci plana çekin ama atmayın."
- **G18 (Arda):** "Yeni sistem eklemeden önce iki tane silin. Bu oyun eksik değil, dağınık."
- **O17 (Serkan):** "Kış gelsin, çatısız saha boş kalsın. O zaman oyuncu çatının değerini anlar."
- **O9 (Onur):** "Rakibi bıraktım çünkü bitti. Bunu bitirmeyin."
- **G16 (İlker):** "Tek kişisiniz. A listesini bitirin, sonra lige geçin. Hepsini aynı anda yapmayın."
