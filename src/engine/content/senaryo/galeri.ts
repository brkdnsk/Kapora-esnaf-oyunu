/** Galeri: alıcılar, ustalar, evrak, pazar dedikodusu */
import { K } from './kit';

export const GALERI_SENARYO = [
  K('y_test_surusu', 'galeri', [11, 18], 'Uzun test sürüşü', 'Bir müşteri arabayı "bir tur atayım" diye aldı, yarım saattir dönmedi. Telefonu da açmıyor.', [
    { l: 'Bekle', risk: { p: 0.8, ok: { msg: 'Müşteri döndü: "Kayınpedere gösterdim abi, kusura bakma."' }, bad: { cash: -2500, cat: 'tamir', huzur: -2, msg: 'Araba döndü ama tamponu çizik. Müşteri inkâr etti.' } } },
    { l: 'Polisi aramaya hazırlan, peşine düş', fx: { min: 40, huzur: -1 } },
  ]),
  K('y_ekspertiz_dostu', 'galeri', [10, 17], 'Ekspertizci dost', 'Ekspertizci Okan: "Bana gönderdiğin her araca indirim yaparım, sen de müşterini bana yolla."', [
    { l: 'Anlaş', fx: { trust: 2, cash: 600 } },
    { l: 'Bağımsız kalayım', fx: { trust: 1 } },
  ], { cd: 30 }),
  K('y_kilometre_teklif', 'galeri', [10, 18], 'Kilometre düşürme', 'Bir "elektronikçi" kapıda: "Stoktaki arabaların kilometresini düşürürüm, değeri artar."', [
    { l: 'Kapı dışarı et', fx: { trust: 3 } },
    { l: 'Polise bildir', fx: { trust: 4, min: 30 } },
  ], { cd: 30 }),
  K('y_galeri_yikama', 'galeri', [9, 15], 'Toplu yıkama', 'Oto yıkamacı Erdal stoktaki bütün arabaları cilalamayı teklif ediyor, galeriye ışıl ışıl görünür.', [
    { l: 'Cilala (1.500 ₺)', fx: { cash: -1500, cat: 'tamir', trust: 1, sat: 1 } },
    { l: 'Su tutsun yeter', fx: {} },
  ]),
  K('y_galeri_kaza', 'galeri', [10, 18], 'Kapıda kaza', 'Galerinin önünde park eden bir minibüs stoktaki arabaya sürttü. Şoför "sigortam yok" diyor.', [
    { l: 'Tutanak tut, sigortaya git', fx: { min: 90, cash: -500, cat: 'tamir' } },
    { l: 'Şoförle anlaş, nakit al', risk: { p: 0.5, ok: { cash: 1500, cat: 'tamir', msg: 'Şoför parayı verdi; boyacıya gidecek.' }, bad: { cash: -2000, cat: 'tamir', msg: 'Şoför "akşama getiririm" deyip kayboldu.' } } },
  ]),
  K('y_hurda_tesvik', 'galeri', [10, 17], 'Hurda teşviki', 'Devlet eski arabalar için hurda teşviki açıkladı; pazardaki 20 yaş üstü arabalar bir anda alıcı buldu.', [
    { l: 'Duyuru as, eski araç soranları yönlendir', fx: { trust: 2, cash: 1000, cat: 'arac' } },
    { l: 'Kulak ver geç', fx: {} },
  ], { cd: 40, can: 'pazar' }),
  K('y_alici_kredi', 'galeri', [11, 18], 'Kredi onayı bekleyen', 'Alıcı arabayı beğendi ama kredisi yarın onaylanacak. "Kimseye satma abi, kaporası da yok."', [
    { l: 'Söze güven, bir gün beklet', risk: { p: 0.6, ok: { trust: 2, cash: 1500, cat: 'arac', msg: 'Kredi çıktı, alıcı tatlıyla geldi; pazarlıkta da biraz yükseldi.' }, bad: { trust: -1, msg: 'Kredi onaylanmadı; bir gün de boşa gitti.' } } },
    { l: '"Kaporasız olmaz"', fx: {} },
  ]),
  K('y_galeri_tabela', 'galeri', [10, 17], 'Işıklı tabela', 'Tabelacı gece de yanan ışıklı "OTO GALERİ" yazısı öneriyor. "Yoldan geçen herkes görür."', [
    { l: 'Taktır (3.500 ₺)', fx: { cash: -3500, cat: 'yatirim_tesis', trust: 3 } },
    { l: 'Gerek yok', fx: {} },
  ], { cd: 40 }),
  K('y_yedek_anahtar', 'galeri', [10, 17], 'Kayıp yedek anahtar', 'Satmak üzere olduğun arabanın yedek anahtarı yok. Alıcı "yedek anahtarsız almam" diyor.', [
    { l: 'Çilingire yaptır (1.800 ₺)', fx: { cash: -1800, cat: 'tamir' } },
    { l: 'Fiyattan indir', fx: { cash: -1000, cat: 'arac' } },
  ]),
  K('y_yabanci_plaka', 'galeri', [11, 17], 'Yabancı plakalı', 'Gurbetçi bir aile yabancı plakalı arabasını "ucuza bırakırım" diye getirdi ama evrakı karışık.', [
    { l: 'Uzak dur', fx: { trust: 1 } },
    { l: 'Komisyonla aracı ol', risk: { p: 0.5, ok: { cash: 3000, cat: 'arac', msg: 'Evrak çözüldü, komisyonu aldın.' }, bad: { cash: -800, min: 120, msg: 'Gümrük evrakıyla iki gün uğraştın, iş yatmadı.' } } },
  ], { cd: 30, can: 'pazar' }),
  K('y_satici_akrabasi', 'galeri', [11, 18], 'Akraba indirimi', 'Uzak bir akraban arabaya bakmaya geldi; "akrabaya fiyat başka olur" diyor.', [
    { l: 'Maliyetine yakın ver', fx: { cash: -1500, cat: 'arac', huzur: 3 } },
    { l: '"İş başka, akrabalık başka"', fx: { huzur: -2 } },
  ], { cd: 25 }),
  K('y_galeri_hirsiz', 'galeri', [6, 9], 'Teyp gitmiş', 'Sabah galeriye geldiğinde stoktaki bir arabanın camı kırılmış, teybi çalınmış.', [
    { l: 'Cam ve teyp taktır (2.200 ₺)', fx: { cash: -2200, cat: 'tamir' } },
    { l: 'Kamera ve alarm (4.000 ₺)', fx: { cash: -4000, cat: 'yatirim_tesis', huzur: 2 } },
  ], { cd: 30 }),
  K('y_motor_sesi', 'galeri', [10, 17], 'Garip ses', 'Stoktaki arabanın motorundan rölantide tık tık ses geliyor. Usta Cemil "küçük iş de olabilir, büyük de" dedi.', [
    { l: 'Hemen baktır (1.200 ₺)', risk: { p: 0.65, ok: { cash: -1200, cat: 'tamir', msg: 'Küçük bir supap ayarıymış.' }, bad: { cash: -4500, cat: 'tamir', msg: 'Zincir değişti; iş büyük çıktı.' } } },
    { l: 'Sesini kısmak için katkı koy', risk: { p: 0.5, ok: {}, bad: { trust: -3, msg: 'Alıcı sesi duydu: "Bunu biliyordun abi."' } } },
  ]),
  K('y_galeri_cay', 'galeri', [11, 18], 'Pazarlıkçı emekli', 'Emekli bir öğretmen her gün gelip aynı arabaya bakıyor, çayını içip gidiyor. Bugün "artık karar verdim" dedi.', [
    { l: 'Çay ısmarla, indirim yap', fx: { cash: -800, cat: 'arac', trust: 2, huzur: 1 } },
    { l: 'Fiyatı koru', risk: { p: 0.5, ok: { msg: 'Öğretmen "yine düşüneyim" dedi.' }, bad: { trust: -1, msg: 'Öğretmen başka galeriden aldı.' } } },
  ]),
  K('y_lastik_seti', 'galeri', [10, 16], 'Lastik fırsatı', 'Lastikçi elinde kalan dört kışlık lastiği yarı fiyatına veriyor. Stoktaki arabaya takarsan "kışa hazır" yazarsın.', [
    { l: 'Al, tak (2.400 ₺)', fx: { cash: -2400, cat: 'tamir', trust: 1 }, h: '-2.400 ₺ · kışın alıcı daha çok' },
    { l: 'Gerek yok', fx: {} },
  ], { can: 'soguk', cd: 30 }),
  K('y_klima_gazi', 'galeri', [10, 16], 'Klima çalışmıyor', 'Yaz geldi, alıcılar ilk iş klimayı açıyor. Stoktaki arabanın klima gazı bitmiş.', [
    { l: 'Gaz doldurt (900 ₺)', fx: { cash: -900, cat: 'tamir' } },
    { l: '"Camları açarsın" de', fx: { trust: -1 } },
  ], { can: 'yaz' }),
  K('y_galeri_rakip', 'galeri', [10, 17], 'Rakip galeri', 'Karşı köşeye yeni bir galeri açıldı; sahibi "sen bizden almazsan biz de senden almayız" havasında.', [
    { l: 'Hoş geldine git, kart bırak', fx: { trust: 2, min: 30 } },
    { l: 'Fiyat savaşına gir', fx: { cash: -1500, cat: 'arac', trust: 1 } },
    { l: 'Umursama', fx: {} },
  ], { cd: 40, can: 'pazar' }),
  K('y_galeri_foto', 'galeri', [10, 17], 'İlan fotoğrafçısı', 'Bir fotoğrafçı stoktaki arabaların ilan fotoğraflarını profesyonel çekmeyi teklif ediyor.', [
    { l: 'Çektir (1.000 ₺)', fx: { cash: -1000, cat: 'arac', trust: 2 } },
    { l: 'Telefonla çekerim', fx: {} },
  ], { cd: 25 }),
  K('y_galeri_noter', 'galeri', [10, 16], 'Noter kuyruğu', 'Satış için notere gittin ama sistem çökmüş; kuyruk sokağa taşmış. Alıcı sıkılmaya başladı.', [
    { l: 'Alıcıya kahvaltı ısmarla, bekleyin', fx: { cash: -400, min: 120, trust: 1 } },
    { l: 'Yarına randevu al', risk: { p: 0.7, ok: {}, bad: { trust: -2, msg: 'Alıcı gece fikrini değiştirdi.' } } },
  ]),
  K('y_galeri_boya', 'galeri', [10, 17], 'Boyalı parça', 'Alıcının getirdiği ekspertiz "sol çamurluk boyalı" diyor. Sen öyle bilmiyordun.', [
    { l: 'Dürüstçe indir', fx: { cash: -1500, cat: 'arac', trust: 3 } },
    { l: '"Ekspertiz yanlış"', risk: { p: 0.4, ok: { msg: 'Alıcı ikna oldu.' }, bad: { trust: -4, msg: 'Alıcı başka ekspertize gitti; boyalıymış. Pazar\'da adın çıktı.' } } },
  ]),
  K('y_galeri_cocuk', 'galeri', [11, 17], 'Ehliyetsiz genç', 'On sekiz yaşında bir genç babasının parasıyla spor görünümlü bir araba almak istiyor. Babası haberdar değil gibi.', [
    { l: 'Babasıyla gelsin', fx: { trust: 3 } },
    { l: 'Sat, işim bu', risk: { p: 0.5, ok: { cash: 2000, cat: 'arac' }, bad: { cash: -500, trust: -4, msg: 'Babası ertesi gün bağırarak geldi, satışı geri aldırdı.' } } },
  ], { cd: 30 }),
  K('y_galeri_sigorta', 'galeri', [10, 17], 'Stok sigortası', 'Sigortacı galerideki araçlar için toplu kasko öneriyor; yangın, sel, hırsızlık dahil.', [
    { l: 'Yaptır (2.800 ₺)', fx: { cash: -2800, cat: 'isletme', huzur: 3 } },
    { l: 'Gerek yok', fx: {} },
  ], { cd: 40 }),
  K('y_galeri_dedikodu', 'galeri', [10, 18], 'Pazar dedikodusu', 'Pazarda "bu hafta dizel fiyatları düşecek" diye bir dedikodu dolaşıyor.', [
    { l: 'Benzinlileri öne çıkar', risk: { p: 0.5, ok: { cash: 1500, cat: 'arac', msg: 'Dedikodu doğru çıktı, benzinli soran çok oldu.' }, bad: { msg: 'Hiçbir şey değişmedi.' } } },
    { l: 'Dedikoduyla iş yapılmaz', fx: {} },
  ], { can: 'pazar' }),
  K('y_galeri_bagis', 'galeri', [10, 17], 'Engelli aracı', 'Bir aile engelli oğulları için uygun bir araba arıyor, bütçeleri dar.', [
    { l: 'Maliyetine bul (karsız)', fx: { trust: 5, huzur: 3, min: 60 } },
    { l: 'Uygun araç yok de', fx: {} },
  ], { cd: 40 }),
  K('y_galeri_sahibinden', 'galeri', [11, 18], 'Değiş tokuş', 'Bir alıcı kendi arabasını verip üstüne para eklemek istiyor. Arabası temiz ama piyasası düşük.', [
    { l: 'Takası kabul et', risk: { p: 0.5, ok: { cash: 2500, cat: 'arac', msg: 'Takasla gelen arabayı ertesi gün kârla sattın.' }, bad: { cash: -1500, cat: 'arac', msg: 'Takasla gelen araba elde kaldı, değerinin altına çıktı.' } } },
    { l: 'Sadece nakit', fx: {} },
  ], { can: 'pazar' }),
  K('y_galeri_jant', 'galeri', [10, 17], 'Jant meraklısı', 'Bir genç stoktaki arabanın jantlarını ayrı satın almak istiyor, iyi para veriyor.', [
    { l: 'Sat, standart jant tak', fx: { cash: 1800, cat: 'arac', trust: -1 } },
    { l: 'Araba jantlı satılır', fx: {} },
  ]),
  K('y_galeri_ruhsat', 'galeri', [10, 16], 'Ruhsat kayıp', 'Satış günü stoktaki arabanın ruhsatı bulunamadı. Çekmeceler altüst.', [
    { l: 'Kayıp ilanı ver, yenisini çıkar (700 ₺)', fx: { cash: -700, min: 90 } },
    { l: 'Bir de dosyalara bak', risk: { p: 0.5, ok: { msg: 'Ruhsat güneşliğin içinden çıktı.' }, bad: { cash: -700, min: 120, huzur: -1, msg: 'Yok. Hem aradın hem çıkarttın.' } } },
  ]),
  K('y_galeri_konvoy', 'galeri', [11, 17], 'Düğün konvoyu', 'Bir aile düğün konvoyu için stoktaki en temiz arabayı bir günlüğüne kiralamak istiyor.', [
    { l: 'Kirala (2.000 ₺)', risk: { p: 0.8, ok: { cash: 2000, cat: 'yan_gelir', msg: 'Araba süslü kurdeleyle geri geldi, tertemiz.' }, bad: { cash: 500, cat: 'yan_gelir', msg: 'Araba geldi ama koltuk pasta lekeli. Kiranın çoğu temizliğe gitti.' } } },
    { l: 'Satılık araba kiralanmaz', fx: {} },
  ]),
  K('y_galeri_kasko', 'galeri', [10, 17], 'Kasko değeri', 'Alıcı kasko değer listesini açmış: "Listede bu araba senin fiyatından düşük."', [
    { l: 'Listeye yaklaş', fx: { cash: -1200, cat: 'arac', trust: 1 } },
    { l: 'Bakımını, ekspertizini anlat', risk: { p: 0.55, ok: { trust: 2, msg: 'Alıcı ikna oldu, fiyattan şaşmadın.' }, bad: { msg: 'Alıcı "düşüneyim" dedi.' } }, fx: { min: 20 } },
  ]),
  K('y_galeri_cekici', 'galeri', [10, 17], 'Yolda kaldı', 'Dün sattığın araba yolda kalmış; alıcı telefonda bağırıyor.', [
    { l: 'Çekici gönder, ustaya baktır (1.800 ₺)', fx: { cash: -1800, cat: 'tamir', trust: 3 } },
    { l: '"Satılan araba garanti dışı"', fx: { trust: -4 } },
  ], { min: 5 }),
];
