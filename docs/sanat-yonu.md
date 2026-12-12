# Sanat yönü: Esnaf — Galeri & Halı Saha

Bu belge oyunun nasıl görüneceğini tek yerde tanımlar. Yeni ekran, görsel ya da çizim
yaptırırken önce buna bakılır. Renk kodları `src/ui/tycoon.css` içindeki değişkenlerdir.

## Ruh hâli

**Gece maçı öncesi mahalle esnafı.** Projektörler yanmış, saha ışıl ışıl, kasada hesap var.
Ciddi ama sıcak; çizgi film değil, rapor ekranı da değil. Oyuncu kendini işini bilen
bir esnaf gibi hissetmeli: sakin koyu zemin, önemli olan her şey altın ışıkla öne çıkar.

## Kamera ve ölçek

- Dikey telefon, 9:16, tek başparmak. Ana bilgi ekranın üst yarısında, butonlar alt yarıda.
- Sahneler (saha, galeri alanı) **hafif yukarıdan, üstten bakış**. İleride çizilecek görseller
  izometrik ya da 3/4 açı olmalı (rakip Halı Saha Tycoon'daki saha görseli gibi açı, onun çizimi değil).

## Şekil dili

- **Yumuşak köşeli dikdörtgenler**: kartlar 16 px, iç satırlar 12 px, etiketler 6 px.
- İnce kenar (1 px), kalın siyah kontur yok, bulanık gölge yok denecek kadar az.
- İkonlar ince çizgili (Lucide), her zaman küçük renkli bir karo içinde; tek başına ikon yok.
- **Emoji hiçbir yerde kullanılmaz.** Her şey çizilir ya da ikonla gösterilir.

## Renkler ve rolleri

| Rol | Renk | Nerede |
|---|---|---|
| Zemin | koyu orman yeşili `--phone #0d130f` | ekran arka planı |
| Kart | `--panel #161f19`, kenar `--card-line #26352b` | bütün paneller |
| İç satır | `--panel-2 #1c2820` | listeler, kutular |
| **Para ve ana eylem** | altın `--gold #f3c94b` | ana butonlar, fiyatlar, kasa ikonu, seçili sekme |
| İyi / kazanç | yeşil `--good #44d27a` | ilerleme, kâr, tamamlanan iş |
| Tehlike / borç | kırmızı `--bad #ff6355` | senet, zarar, protesto |
| Uyarı | turuncu `--warn #f5a83a` | yaklaşan vade, ipucu kutusu |
| Bilgi / galeri | mavi `--info #5fb3ff` | araçlar, nötr bildirim |
| Hayat | pembe `#ff8fb0` | huzur, sevgili, aile |

Kural: **altın sadece para ve "şimdi bunu yap" için.** Her yerde altın kullanılırsa vurgusu kaybolur.

## Yazı

- Başlıklar: **Barlow Condensed 800, büyük harf** (GÜNÜN İŞLERİ, SU KESİNTİSİ).
- Rakamlar: Barlow Condensed 700, sabit genişlikli rakam (kasa, fiyat, saat).
- Metin: Barlow 500–700.
- Ton: kısa, esnaf ağzı, "·" ile dizilmiş kuru ipucu listesinden kaçınılır.

## Detay nereye, nereye değil

- Detay: para rakamları, sahadaki oyuncular, galerideki araçlar, olay kartının ikonu.
- Sade kalan: arka plan, kart zeminleri, alt menü.

## Hareket (his)

- Para kazanılınca **kaynağından kasaya altın para uçar** (kantin, saha, galeri).
- Hedefe yaklaşınca ilerleme belirginleşir; bitince kısa bir altın kutlama.
- Basılan buton hafifçe küçülür; ani ve büyük zıplamalar yok.

## İmza detay

**Projektör ışığı.** Oyunu tanınır kılan tek detay: gece saatlerinde sahanın köşelerindeki
projektörlerden düşen sıcak altın hale. Arayüzdeki altın renk bu ışıktan gelir. İleride
çizilecek saha görselinde de en dikkat çeken şey bu ışık olmalı.
*(Önerildi, onay bekliyor.)*

## Kaçınılacaklar

- Düz krem zemin ve çıplak şekiller (genel "yapay zekâ uygulaması" görünümü)
- Kalın siyah konturlu retro görünüm (denendi, beğenilmedi)
- Parlak gökyüzü mavisi, şekerli degrade butonlar (denendi, beğenilmedi)
- Emoji, hazır stok ikon yığını, her başlıkta farklı renk
- Rakip oyunların çizimlerini, logolarını ya da karakterlerini kopyalamak

## İleride çizilecek görseller için not

Saha, galeri alanı, araçlar ve karakterler aynı açıdan, aynı ışıkla, koyu yeşil zemin üzerinde
okunacak şekilde. Araçlar renkleriyle ayırt edilebilir; karakterlerin her biri ayrı silüet.
