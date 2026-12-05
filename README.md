# Esnaf: Galeri & Halı Saha

Türkiye esnaf gerçekliğine oturan, dikey (9:16) oynanan bir girişimci simülasyonu. Oto galeri ve halı saha işletiyorsun; nakit dar, senetler yakın.

## Çalıştırma

```bash
npm install
npm run dev      # http://localhost:5173 (telefon görünümü için tarayıcıda mobil görünüm)
npm test         # motor testleri + denge simülasyonu
npm run build
```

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
