# Esnaf: Galeri & Halı Saha

Türkiye esnaf gerçekliğine oturan, dikey (9:16) oynanan bir girişimci simülasyonu. Oto galeri ve halı saha işletiyorsun; nakit dar, senetler yakın.

## Çalıştırma

```bash
npm install
npm run dev      # http://localhost:5173 (telefon görünümü için tarayıcıda mobil görünüm)
npm test         # motor testleri (hızlı)
npm run sim      # denge simülasyonu (Kolay/Normal/Zor, uzun sürer)
npm run build    # dist/ : çevrimdışı çalışan PWA
```

Node 22 gerekir (`nvm use`, bkz. `.nvmrc`).

## Telefona yükleme (çevrimdışı)

`npm run build` çıktısı (`dist/`) herhangi bir statik sunucuda (HTTPS) yayınlanabilir; yollar görelidir, alt klasörde de çalışır.
İlk açılışta servis işçisi tüm dosyaları önbelleğe alır, sonrasında oyun internetsiz açılır.

- Android / Chrome: giriş ekranındaki **📲 Telefona yükle** düğmesi.
- iPhone / Safari: Paylaş → **Ana Ekrana Ekle**.

GitHub Pages: `npm run deploy` derleyip `gh-pages` dalına gönderir (Settings → Pages → Branch: gh-pages / root).

Yerelde denemek için: `npm run build && npx vite preview`.

## Mimari

```
src/engine/            saf TypeScript oyun motoru (arayüzden bağımsız, sabit tohumlu)
  types.ts             tüm veri modelleri (GameState, Vehicle, PitchSlot, Note, Market…)
  reducer.ts           step(state, action) → yeni state. Arayüz sadece aksiyon gönderir.
  clock.ts             zaman akışı: yarım saatlik sınırlar, olay çıkınca durur, gün kapanışı
  events.ts            olay/kriz motoru (rastgele havuz + sistem olayları)
  content/events.ts    olay kartları (içerik; yeni kriz eklemek için buraya)
  systems/             pitch (halı saha), gallery, finance (senet/kasa), market (borsa/altın)
  sim/                 ekransız bot + denge raporu
src/ui/                React arayüz (Zustand store, 9:16 kabuk, alttan açılan paneller)
```

## Çekirdek döngü

- 08:00–24:00 tek gün ≈ 3 dakika. Aksiyonlar zaman harcar, karar kartı çıkınca saat durur.
- Gündüz: galeri (ekspertiz, tamir, ilan, pazarlık, kapora), telefon rezervasyonları, yan işler, borsa seansı (10–18), kuyumcu (09–20).
- Akşam 19–24: maçlar; iptal, eksik oyuncu, "haftaya vereyim", komşu şikayeti, denetim.
- 24:00: vadesi gelen senetler kasadan ödenir. Para yetmezse erteleme / kısmi ödeme / tefeci / protesto.
- 2 protesto = icra (oyun biter). 30. gün sonunda net durum ≥ 0 ise kazandın.

## Ritim (oyuncu boş kalmasın)

- Bir oyun saati hiçbir şey olmazsa ritim yöneticisi devreye girer: kapı müşterisi (2. günden sonra, günde bir), fırsat balonu (toptancı, hurdacı, acil satıcı, ilan, esnaf çayı; her biri günde bir; toptancı/hurdacı/çay gerçek seçimli kart açar) ya da günde bir olay kartı (`src/engine/systems/rhythm.ts`).
- Doğal olay şansı bu yüzden %32 düşük: olaylar artmadı, boşluklara yayıldı.
- **Tezgâh:** maç sırasında 20 saniyelik kantin servis oyunu; maç başına bir kez, saat durur.

## Hayat (dükkânın dışı)

- **Huzur** göstergesi (üst barda kalp): her gece azalır, sevdiklerine vakit/para ayırınca artar. 75 üstü pazarlıkta +1 sabır ve gece güven; 25 altı tersi (`src/engine/systems/life.ts`).
- **Aşk hikâyesi:** tanışma → yemek → sevgili → nişan → düğün. Sevgilinin adını yeni oyunda oyuncu seçer. İhmal edilirse ayrılık.
- **Kerem** (borç isteyen arkadaş), **aile** (annenin hastanesi, kardeşin dershanesi, bayram) ve 12 gündelik dert kartı (`src/engine/content/events5.ts`).
- Günde en fazla bir hayat kartı; her kartta bedava bir seçenek var. Oyun sonu metnine hayat cümlesi eklenir.
- **Hafıza:** araç sattığın kişiler hatırlanır. Gizli kusurla satılan araç sahibi şikâyete gelebilir; adil fiyattan alan akrabasını getirir.
- Kartlar geçmiş kararlara gönderme yapar (yemeği reddettin mi, annenin yanında mıydın, Kerem borcunu ödedi mi); düğünde hepsi geri döner.
- Bitiş ekranında **Hikâyen** bölümü: aşk, aile, dost, müşteriler ve huzur.

## Nakit taktikleri ve riskli kararlar

- **Senet kırdırma:** Kasa'daki alacak senetleri 09:00–18:00 arası Sarraf Nuri'ye iskontoyla satılır (vade ve riske göre %4–45). Gece senet krizinde "Sarrafı ara" seçeneği gece tarifesiyle hepsini kırdırır.
- **Ek kartlar ve zincirler** (`src/engine/content/events7.ts`): 30 rastgele kart ve 3 zincir (Nermin Teyze → zabıta, rakip galeri → Tayfun Bey, çaycı Ali → annesi). Zincirler `follow()` ile n gün sonra takip kartı kuyruğa koyar.
- **Araç geçmişi:** her ilanda satıcının anlattığı tek satırlık hikâye; gizli kusurlu araçların yarısında yalan. Ekspertiz yalanı ortaya çıkarırsa satıcının tabanı %6 iner.
- **İlk günler:** 14:00'te makul fiyatlı ilana garanti alıcı (ilk 3 gün), ilk senet 4. gün, oto pazarında senetle alınabilir ucuz araç garanti. Akşam kartları saatte en fazla bir.
- **Ekonomi:** tezgâh ödülü o günün saha cirosuna bağlı; uzun seri memnuniyet +3. Kira 4.000 ₺/gün (kolayda %30 az).
- **Rütbe anı ve hikâye kartı:** rütbe atlayınca tam ekran ayrıcalık ekranı; bölüm sonunda Hikâyen satırlarıyla PNG paylaşım kartı (`src/ui/shareCard.ts`).
- **Riskli kartlar** (`src/engine/content/events6.ts`): belediye ihalesi, Emlakçı Rıza ortaklığı, yerel TV reklamı, faturasız çay, köydeki tarla. Beklenen değer hafif artı, sapma yüksek; her kartta bedava çıkış var.
- **Oto pazarı sıralaması:** Yeni / Piyasa altı / En ucuz; piyasanın %5+ altındaki ilanlara rozet.

## Kariyer

- **Bölümler:** 1. Batmamak (net ≥ 0) → 2. Borçtan kurtul (120 bin) → 3. Büyü (2 dükkân, 200 bin) → 4. Çarşının ağası (3 dükkân, 300 bin). Sonra serbest sezonlar.
- **Rütbe:** Çırak → Kalfa → Usta → Esnaf → Esnaf ağası → Çarşı reisi → Semt büyüğü → Şehir esnafı → Duayen → Yaşayan efsane. Puan; satış, alış, dükkân, günün işleri ve bölüm zaferinden gelir. Her rütbe kalıcı bir ayrıcalık verir (`src/engine/systems/career.ts`).
- **Günün işleri:** her sabah 3 küçük hedef; hepsi biterse dayıdan harçlık.
- `npx vitest run src/engine/sim/career.test.ts`: 4 bölümlük kariyer simülasyonu.
