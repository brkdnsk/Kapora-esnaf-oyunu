/** Akşam hayatı, mevsimler, dayının hikâyeleri */
import { K } from './kit';

export const AKSAM_SENARYO = [
  K('y_dayi_hikaye', 'genel', [12, 18], 'Dayının nasihati', 'Dayın kantinde çayını içerken: "Ben ilk dükkânı açtığımda veresiye defterim kasamdan kalındı. Defteri ince tut yeğenim."', [
    { l: 'Defteri birlikte gözden geçir', fx: { min: 45, huzur: 2, trust: 1 } },
    { l: 'Dinle, çay tazele', fx: { huzur: 1 } },
  ], { cd: 20 }),
  K('y_dayi_tavla', 'hayat', [14, 19], 'Dayıyla tavla', 'Dayın tavlayı açmış: "Bir el atalım, kaybeden akşam yemeğini ısmarlar."', [
    { l: 'Oyna', risk: { p: 0.45, ok: { huzur: 4, msg: 'Dayını mars ettin, akşam yemeği ondan.' }, bad: { cash: -600, huzur: 2, msg: 'Dayın yine kazandı; kebap senden.' } }, fx: { min: 40 } },
    { l: '"İş var dayı"', fx: { huzur: -1 } },
  ], { cd: 15 }),
  K('y_dayi_eski_dost', 'genel', [10, 17], 'Dayının eski dostu', 'Dayının eski ortağı Rasim çıkageldi: "Yeğene bir iş getirdim: toptancı tanıdığım var, kantine ucuz mal."', [
    { l: 'Dinle, dene', risk: { p: 0.6, ok: { kantin: 4, cash: 500, cat: 'kantin', msg: 'Rasim\'in toptancısı gerçekten ucuzmuş.' }, bad: { cash: -1200, cat: 'kantin', msg: 'Malların yarısının tarihi geçmiş çıktı.' } } },
    { l: 'Kibarca geri çevir', fx: {} },
  ], { cd: 30 }),
  K('y_mac_sonu_sohbet', 'saha', [21, 23], 'Gece sohbeti', 'Son maçtan sonra {T} kantinde oturdu kaldı; sohbet koyulaştı, kalkmak bilmiyorlar.', [
    { l: 'Çayları tazele, sen de otur', fx: { huzur: 2, kantin: 1, min: 40 } },
    { l: 'Işıkları kıs, nazikçe kapat', fx: {} },
  ], { can: 'takim' }),
  K('y_mac_sakatlik_hafif', 'saha', [19, 23], 'Burkulan bilek', '{T} maçında bir oyuncunun bileği burkuldu; ayağına basamıyor.', [
    { l: 'Buz ve sargı, taksiyi sen öde (500 ₺)', fx: { cash: -500, sat: 3, trust: 1 } },
    { l: 'Buz ver', fx: { sat: 1 } },
    { l: '"Halıda olur böyle şeyler"', fx: { sat: -2 } },
  ], { can: 'takim' }),
  K('y_aksam_ezan', 'saha', [18, 21], 'Ezan arası', 'Akşam ezanı okunurken {T} maçı durdurdu; kaptan "ezan bitince devam" diyor, süre kısalıyor.', [
    { l: 'Süreyi uzat', fx: { sat: 2 } },
    { l: 'Süre süredir', fx: { sat: -1 } },
  ], { can: 'takim', cd: 20 }),
  K('y_aksam_misafir', 'saha', [19, 22], 'Ünlü misafir', 'Mahallenin futbolcusu, şimdi üst ligde oynayan Tarık annesini ziyarete gelmiş; sahaya uğradı.', [
    { l: 'Gençlerle fotoğraf, maç izlesin', fx: { trust: 4, sat: 3, kantin: 2 } },
    { l: 'İmzalı forma iste, duvara as', fx: { trust: 3 } },
  ], { cd: 45, min: 6 }),
  K('y_aksam_elektrik', 'saha', [19, 23], 'Mahallede elektrik kesildi', 'Bütün mahallede elektrik kesildi. Sahada da karanlık; takımlar bekliyor.', [
    { l: 'Jeneratör kirala (2.500 ₺)', fx: { cash: -2500, cat: 'fatura', sat: 3, trust: 2 } },
    { l: 'Maçları iptal et, kaporaları iade', fx: { cash: -2000, cat: 'saha', sat: -1 } },
    { l: 'Araba farlarıyla oynansın', risk: { p: 0.5, ok: { sat: 4, trust: 2, msg: 'Farların ışığında efsane maç; herkes konuşuyor.' }, bad: { sat: -3, msg: 'Biri karanlıkta çarpıştı, maç yarıda kaldı.' } } },
  ], { can: 'takim', cd: 30 }),
  K('y_aksam_yagmur_ani', 'saha', [18, 22], 'Sağanak', 'Maçın ortasında sağanak bastırdı. {T} "devam" diyor ama halı göl oldu.', [
    { l: 'Devam etsinler', fx: { zemin: -5, sat: 2 } },
    { l: 'Maçı ertele, saat hakkı ver', fx: { sat: 1, cash: -1200, cat: 'saha' } },
  ], { can: 'takim' }),
  K('y_aksam_kayip_cocuk', 'genel', [18, 22], 'Kaybolan çocuk', 'Bir anne telaşla sahaya geldi: yedi yaşındaki oğlu maç izlemeye gelmiş, şimdi görünmüyor.', [
    { l: 'Maçı durdur, herkes arasın', risk: { p: 0.85, ok: { trust: 5, msg: 'Çocuk kantinin arkasında kedi sevmeye dalmış. Anne ağladı, mahalle alkışladı.' }, bad: { trust: 2, msg: 'Çocuk evine dönmüş; anne sonra teşekküre geldi.' } }, fx: { sat: -1 } },
    { l: 'Anons et, maç sürsün', fx: { trust: 1 } },
  ], { cd: 40 }),
  K('y_aksam_hediye', 'saha', [19, 23], 'Kaptandan hediye', '{K} sezonun en iyi sahası diye bir plaket yaptırmış, kantinin duvarına asmak istiyor.', [
    { l: 'As, yemek ısmarla (1.200 ₺)', fx: { cash: -1200, sat: 4, trust: 3 } },
    { l: 'As', fx: { sat: 2, trust: 2 } },
  ], { can: 'takim', min: 10, cd: 40 }),
  K('y_aksam_saat_degis', 'saha', [12, 18], 'Saat takası', '{T} kendi saatini başka takımla değiştirmek istiyor; iki takım da "sen karar ver" diyor.', [
    { l: 'Takasa izin ver', fx: { sat: 2 } },
    { l: '"Saatler sabit"', fx: { sat: -1, trust: 1 } },
  ], { can: 'takim' }),
  K('y_aksam_fazla_kisi', 'saha', [19, 23], 'On sekiz kişi', '{T} yedi kişilik maça on sekiz kişi gelmiş; "dönüşümlü oynarız" diyorlar, kantin önü dolu.', [
    { l: 'Kişi başı küçük ek ücret', fx: { cash: 900, cat: 'saha', sat: -1 } },
    { l: 'Kantine yönlendir', fx: { kantin: 3 } },
  ], { can: 'takim' }),
  K('y_aksam_hakem_kursu', 'saha', [12, 18], 'Hakem kursu', 'Amatör hakem derneği gece kursu için sahayı soruyor; kursiyerler pratik maç yönetecek.', [
    { l: 'Ver (1.500 ₺)', fx: { cash: 1500, cat: 'saha', sat: 1 } },
    { l: 'Bedava ver, hakemleri bize ucuza versinler', fx: { trust: 2, sat: 2 } },
  ], { cd: 40 }),
  K('y_kis_salep', 'saha', [18, 22], 'Salep', 'Soğuk akşamlarda takımlar "bir salep olsa" diyor. Salep makinesi kiralanabiliyor.', [
    { l: 'Kirala (1.400 ₺)', fx: { cash: -1400, cat: 'kantin', kantin: 6 } },
    { l: 'Hazır paketten yap', fx: { cash: -400, cat: 'kantin', kantin: 2 } },
  ], { can: 'soguk', cd: 20 }),
  K('y_kis_buzlanma', 'saha', [8, 13], 'Buzlanma', 'Gece don olmuş; halının kenarları buz tuttu. Akşama kadar çözülmezse tehlikeli.', [
    { l: 'Tuz serpme (600 ₺)', fx: { cash: -600, cat: 'bakim', zemin: -1 } },
    { l: 'Sıcak su dök', risk: { p: 0.5, ok: { min: 40 }, bad: { zemin: -4, msg: 'Su tekrar dondu, buz pisti oldu.' } } },
  ], { can: 'kis' }),
  K('y_kis_isitici', 'saha', [10, 17], 'Soyunma odası soğuk', 'Takımlar soyunma odasının buz gibi olduğundan şikâyetçi.', [
    { l: 'Elektrikli ısıtıcı (1.600 ₺)', fx: { cash: -1600, cat: 'yatirim_tesis', sat: 3 } },
    { l: 'Battaniye koy', fx: { cash: -300, sat: 1 } },
  ], { can: 'kis', cd: 30 }),
  K('y_yaz_gece_maci', 'saha', [12, 18], 'Gece yarısı maçı', 'Yaz geceleri serin. Gençler 00:00\'da da maç yapmak istiyor, "ışık parasını biz öderiz" diyorlar.', [
    { l: 'Gece maçı aç', fx: { cash: 2500, cat: 'saha', trust: -1, huzur: -2 } },
    { l: 'Komşular şikâyet eder', fx: {} },
  ], { can: 'yaz', cd: 15 }),
  K('y_yaz_sinek', 'saha', [19, 23], 'Sivrisinek', 'Yaz akşamı sahanın kenarındaki su birikintisinden sivrisinek bulutu kalktı.', [
    { l: 'İlaçlat (1.000 ₺)', fx: { cash: -1000, cat: 'bakim', sat: 2 } },
    { l: 'Kantinde sinek kovar sat', fx: { cash: 300, cat: 'kantin', sat: -1 } },
  ], { can: 'yaz' }),
  K('y_yaz_tatil', 'hayat', [10, 18], 'Tatil planı', 'Sevdiğin "üç gün deniz kenarına gidelim" diyor. İş tam yoğun.', [
    { l: 'Hafta sonu git, ekibe bırak', fx: { cash: -5000, cat: 'hayat', huzur: 8, sat: -2 } },
    { l: 'Bir günlük plaj', fx: { cash: -1200, cat: 'hayat', huzur: 4 } },
    { l: '"Sezon bitsin"', fx: { huzur: -4 } },
  ], { can: 'yaz', cd: 40 }),
  K('y_sonbahar_okul', 'saha', [14, 18], 'Okullar açıldı', 'Okullar açıldı; öğrenciler okuldan sonra ucuz saat istiyor.', [
    { l: 'Öğrenci tarifesi aç (16:00–18:00)', fx: { cash: 1500, cat: 'saha', trust: 2, zemin: -2 } },
    { l: 'Gerek yok', fx: {} },
  ], { can: 'sonbahar', cd: 30 }),
  K('y_ilkbahar_lig', 'saha', [11, 17], 'Bahar ligi', 'Mahalle muhtarlığı bahar şenliğinde mini turnuva yapmak istiyor, ödülünü esnaf koyacak.', [
    { l: 'Kupa senden (2.000 ₺)', fx: { cash: -2000, trust: 5, kantin: 3 } },
    { l: 'Sadece saha ver', fx: { trust: 2, zemin: -3 } },
  ], { can: 'ilkbahar', cd: 30 }),
  K('y_bayram', 'genel', [9, 13], 'Bayram sabahı', 'Bayram sabahı. Mahalle çocukları şeker toplamaya kantine geldi; takımlar bugün maç yapmayacak gibi.', [
    { l: 'Şeker ve harçlık dağıt (800 ₺)', fx: { cash: -800, trust: 4, huzur: 3 } },
    { l: 'Şeker dağıt', fx: { cash: -200, trust: 2, huzur: 2 } },
  ], { cd: 45 }),
  K('y_aksam_sarki', 'saha', [21, 23], 'Kantinde türkü', 'Son maçtan sonra bir oyuncu sazını çıkardı; kantinde türkü başladı.', [
    { l: 'Bırak, çaylar benden (400 ₺)', fx: { cash: -400, huzur: 3, sat: 2, kantin: 1 } },
    { l: 'Saat geç, kapat', fx: {} },
  ]),
  K('y_aksam_yeni_takim', 'saha', [17, 21], 'Yeni takım kapıda', 'Hiç tanımadığın bir takım kapıda: "Bize de bir saat, kalıcı olmak istiyoruz."', [
    { l: 'Deneme maçı ver, indirimle', fx: { cash: -500, cat: 'saha', sat: 2, trust: 1 } },
    { l: '"Saatler dolu, sıraya yazayım"', fx: {} },
  ]),
  K('y_aksam_fotografci', 'saha', [19, 22], 'Takım fotoğrafı', 'Bir fotoğrafçı maç sonu takım fotoğrafı çekip satmak istiyor; kâr yarı yarıya.', [
    { l: 'Kabul', fx: { cash: 700, cat: 'yan_gelir', sat: 1 } },
    { l: 'Rahatsız etmesin', fx: {} },
  ], { cd: 20 }),
  K('y_aksam_kayit', 'saha', [11, 17], 'Rezervasyon defteri', 'Rezervasyonlar telefonda, deftere karışıyor. Bir uygulama firması online rezervasyon öneriyor.', [
    { l: 'Kullan (aylık 1.500 ₺)', fx: { cash: -1500, cat: 'isletme', sat: 3, trust: 1 } },
    { l: 'Defter yeter', risk: { p: 0.7, ok: {}, bad: { sat: -3, msg: 'İki takım aynı saate yazılmış; kantin önünde tartışma.' } } },
  ], { cd: 40 }),
  K('y_aksam_soyunma_hirsiz', 'saha', [20, 23], 'Soyunma odasında hırsızlık', '{T} oyuncusunun telefonu soyunma odasından çalınmış. Kaptan sana bakıyor.', [
    { l: 'Polisi ara, herkes beklesin', fx: { min: 60, trust: 2, sat: -1 } },
    { l: 'Kilitli dolap sözü ver, telefonu ödeme', fx: { sat: -2 } },
    { l: 'Yarı parasını öde (2.500 ₺)', fx: { cash: -2500, sat: 3, trust: 2 } },
  ], { can: 'takim', cd: 30 }),
  K('y_aksam_aile', 'hayat', [19, 22], 'Sevdiğin sahaya geldi', 'Sevdiğin akşam yemeği getirdi, kantinin önünde seni bekliyor.', [
    { l: 'Yarım saat ara ver, beraber ye', fx: { huzur: 5, min: 30 } },
    { l: 'Çabucak ye, işe dön', fx: { huzur: 1 } },
  ], { cd: 15 }),
  K('y_aksam_kucuk_kaptan', 'saha', [17, 20], 'Küçük kaptan', 'On yaşında bir çocuk kumbarasını getirmiş: "Abi doğum günümde arkadaşlarla bir saat oynayabilir miyiz?" Kumbarada 300 ₺ var.', [
    { l: 'Kumbarası kendinde kalsın, bedava', fx: { trust: 4, huzur: 4 } },
    { l: 'Kumbarayı al, saati ver', fx: { cash: 300, cat: 'saha', huzur: 1 } },
  ], { cd: 45 }),
  K('y_aksam_trafik', 'saha', [18, 21], 'Trafik sıkıştı', 'Ana caddede kaza var; {T} "yirmi dakika gecikiriz" diye aradı.', [
    { l: 'Sonraki maçı kaydır', fx: { sat: 1, min: 10 } },
    { l: 'Süreden düşer', fx: { sat: -2 } },
  ], { can: 'takim' }),
];
