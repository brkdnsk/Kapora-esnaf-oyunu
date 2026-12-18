/** Mahalle, kasa ve ev: komşular, esnaf, borç-alacak, aile */
import { K } from './kit';

export const MAHALLE_SENARYO = [
  K('y_cenaze', 'genel', [10, 17], 'Mahallede cenaze', '{A}\'nın babası vefat etmiş. Esnaf helva dağıtıyor, akşam mevlit var.', [
    { l: 'Helva dağıt, akşam sahayı kapat', fx: { cash: -1500, trust: 5, huzur: 2 }, h: '-1.500 ₺ · güven çok artar' },
    { l: 'Taziyeye git', fx: { min: 60, trust: 3 } },
    { l: 'Çiçek gönder (500 ₺)', fx: { cash: -500, trust: 1 } },
  ], { cd: 25 }),
  K('y_dugun_davet', 'hayat', [11, 18], 'Düğün daveti', '{A} kızını evlendiriyor, seni de çağırdı. Takı takılacak.', [
    { l: 'Takı tak (4.000 ₺)', fx: { cash: -4000, cat: 'hayat', trust: 4, huzur: 2 } },
    { l: 'Zarf ver (1.500 ₺)', fx: { cash: -1500, cat: 'hayat', trust: 2, huzur: 1 } },
    { l: 'İşim var, gidemem', fx: { trust: -2 } },
  ], { cd: 20 }),
  K('y_sunnet', 'hayat', [11, 18], 'Sünnet düğünü', '{A} oğlunu sünnet ettiriyor; davul zurna sahanın önünden geçecek. "Bir el salla, gönlü olsun."', [
    { l: 'Çocuğa harçlık ver (500 ₺)', fx: { cash: -500, trust: 2, huzur: 1 } },
    { l: 'Sahayı yarım saat konvoya aç', fx: { trust: 3, sat: -1 } },
  ], { cd: 20 }),
  K('y_iftar', 'genel', [15, 19], 'Mahalle iftarı', 'Muhtarlık sokak iftarı düzenliyor, esnaftan katkı bekliyor.', [
    { l: 'Kantinden çorba ve su ver (2.000 ₺)', fx: { cash: -2000, trust: 5, huzur: 2 } },
    { l: 'Masa sandalye ver', fx: { trust: 2 } },
    { l: 'Bu sefer olmaz', fx: { trust: -1 } },
  ], { cd: 30 }),
  K('y_komsu_borc', 'kasa', [10, 18], 'Komşu borç istedi', '{A}: "Kira sıkıştı evladım, ay sonuna kadar 5.000 ₺ verebilir misin?"', [
    { l: 'Ver', risk: { p: 0.7, ok: { cash: 500, trust: 3, msg: '{A} borcunu bir kutu baklavayla geri getirdi.' }, bad: { trust: 1, msg: '{A} borcu ödeyemedi; gördüğünde yolunu değiştiriyor.' } }, fx: { cash: -5000, cat: 'diger' } },
    { l: 'Yarısını ver, "helal olsun"', fx: { cash: -2500, trust: 3, huzur: 1 } },
    { l: '"Benim de durumum yok"', fx: { trust: -1 } },
  ], { min: 4 }),
  K('y_fatura_hatasi', 'kasa', [10, 16], 'Yüksek elektrik faturası', 'Elektrik faturası iki katı gelmiş. Sayaç okuyucunun hatası olabilir.', [
    { l: 'İtiraz et, kuyrukta bekle', risk: { p: 0.6, ok: { cash: 1800, cat: 'fatura', msg: 'İtiraz kabul edildi, fazla para iade edildi.' }, bad: { msg: 'Fatura doğru çıktı. Projektörler fazla yanıyormuş.' } }, fx: { min: 90 } },
    { l: 'Öde geç', fx: {} },
  ]),
  K('y_vergi_memuru', 'kasa', [10, 16], 'Vergi yoklaması', 'Maliyeden yoklama memuru geldi, kantin fişlerine bakıyor.', [
    { l: 'Defterleri aç', risk: { p: 0.7, ok: { trust: 2, msg: 'Defterler tertemiz çıktı.' }, bad: { cash: -3000, cat: 'ceza', msg: 'Fiş kesilmemiş birkaç satış bulundu, ceza yazıldı.' } } },
    { l: 'Muhasebeciyi ara (800 ₺)', fx: { cash: -800, min: 30 }, h: '-800 ₺ · ceza riski yok' },
  ], { min: 5, cd: 18 }),
  K('y_muhtar_secimi', 'genel', [11, 18], 'Muhtar adayı', 'Muhtar adayı Ferit sahanın duvarına afiş asmak istiyor; karşılığında "seçilirsem otopark izni" vaat ediyor.', [
    { l: 'As, adayı destekle', risk: { p: 0.5, ok: { trust: 3, msg: 'Ferit seçildi; ilk ziyareti sana oldu.' }, bad: { trust: -3, msg: 'Ferit kaybetti; yeni muhtar sana pek sıcak bakmıyor.' } } },
    { l: 'Tarafsız kal, iki adaya da yer ver', fx: { trust: 1 } },
    { l: 'Siyasete bulaşmam', fx: {} },
  ], { cd: 40 }),
  K('y_bakkal_veresiye', 'kasa', [9, 14], 'Bakkalın teklifi', 'Bakkal Remzi: "Kantinin kolasını benden al, ay sonu öde. Toptancıdan pahalı ama vadeli."', [
    { l: 'Anlaş', fx: { cash: 1500, cat: 'kantin', trust: 1 }, h: 'bu ay +1.500 ₺ nakit · bakkal dostluğu' },
    { l: 'Toptancıda kal', fx: {} },
  ], { cd: 30 }),
  K('y_hirsiz', 'genel', [6, 9], 'Gece hırsız', 'Sabah geldiğinde kantinin kilidi kırılmış; kasadaki bozuk para ve birkaç koli içecek gitmiş.', [
    { l: 'Polise git, tutanak tut', fx: { cash: -1200, min: 60, trust: 1 } },
    { l: 'Kamera taktır', fx: { cash: -4700, cat: 'yatirim_tesis', trust: 2, huzur: 1 }, h: '-4.700 ₺ (kayıp ve kamera) · güven artar' },
    { l: 'Mahallede sor', risk: { p: 0.35, ok: { cash: -200, trust: 2, msg: 'Çocuklar yapmış; aileleri parayı getirdi, özür dilediler.' }, bad: { cash: -1200, huzur: -2, msg: 'Kimse bir şey görmemiş.' } } },
  ], { cd: 25, min: 6 }),
  K('y_kayip_kedi', 'hayat', [10, 18], 'Kayıp kedi', '{A}\'nın kedisi kaybolmuş, sahanın duvarına ilan asmak istiyor.', [
    { l: 'İlanı as, akşam maçta duyur', fx: { trust: 2, huzur: 1 } },
    { l: 'Kendin de ara', risk: { p: 0.4, ok: { trust: 4, huzur: 2, msg: 'Kedi kantinin deposundan çıktı!' }, bad: { huzur: -1 } }, fx: { min: 30 } },
  ]),
  K('y_kira_artisi', 'kasa', [10, 16], 'Arsa sahibi', 'Arsa sahibi Necdet Bey uğradı: "Enflasyon malum, kirayı biraz artırmamız lazım."', [
    { l: 'Pazarlık et', risk: { p: 0.55, ok: { trust: 1, msg: 'Necdet Bey "gelecek aya bakarız" dedi.' }, bad: { cash: -3000, cat: 'kira', msg: 'Necdet Bey bu ay fark istedi.' } } },
    { l: 'Altı aylık peşin teklif et', fx: { cash: -6000, cat: 'kira', trust: 2 }, h: '-6.000 ₺ şimdi · artış olmaz' },
    { l: 'Kabul et', fx: { cash: -2000, cat: 'kira' } },
  ], { min: 8, cd: 30 }),
  K('y_esnaf_dernegi', 'genel', [11, 17], 'Esnaf derneği', 'Esnaf derneği yemek düzenliyor, masa başı 1.000 ₺. Herkes orada olacak.', [
    { l: 'Git (1.000 ₺)', fx: { cash: -1000, trust: 4, min: 90 } },
    { l: 'Gidemem ama bağış yap (500 ₺)', fx: { cash: -500, trust: 1 } },
    { l: 'Gitme', fx: { trust: -1 } },
  ], { cd: 25 }),
  K('y_sokak_kazi', 'genel', [9, 15], 'Yol kazısı', 'Doğalgaz kazısı sahanın önündeki yolu kapattı. Arabalar giremiyor.', [
    { l: 'Takımlara arka sokağı tarif et', fx: { min: 20, sat: -1 } },
    { l: 'İşçilere çay götür, rampayı açtır', fx: { cash: -300, sat: 1, trust: 1 } },
    { l: 'Belediyeye şikâyet', risk: { p: 0.5, ok: { msg: 'Ertesi gün rampa açıldı.' }, bad: { sat: -3, msg: 'Kazı bir hafta sürdü, akşamlar sönük geçti.' } } },
  ]),
  K('y_eski_dost', 'hayat', [12, 20], 'Askerlik arkadaşı', 'Askerlik arkadaşın Serkan şehre gelmiş, akşam yemeğe çağırıyor.', [
    { l: 'Git, akşamı ona ayır', fx: { huzur: 5, min: 120 } },
    { l: 'Sahaya çağır, maç izleyin', fx: { huzur: 3, kantin: 1 } },
    { l: 'Başka zaman', fx: { huzur: -1 } },
  ]),
  K('y_anne_aradi', 'hayat', [10, 20], 'Annen aradı', 'Annen aradı: "Oğlum ne zamandır gelmiyorsun, dolma yaptım."', [
    { l: 'Akşam git', fx: { huzur: 6, min: 120 } },
    { l: 'Telefonda uzun konuş', fx: { huzur: 2, min: 30 } },
    { l: '"Bu hafta yoğunum anne"', fx: { huzur: -3 } },
  ]),
  K('y_disci', 'hayat', [9, 17], 'Diş ağrısı', 'Sabahtan beri dişin zonkluyor. Dişçi bugün için bir saat bulabilir.', [
    { l: 'Git (2.500 ₺)', fx: { cash: -2500, cat: 'hayat', huzur: 3, min: 90 } },
    { l: 'Ağrı kesiciyle idare et', risk: { p: 0.5, ok: {}, bad: { huzur: -5, msg: 'Akşam ağrı dayanılmaz oldu, kimseye yüzün gülmedi.' } } },
  ], { cd: 30 }),
  K('y_lotarya', 'kasa', [10, 20], 'Piyango bileti', 'Simitçi Bayram yılbaşı biletinin çeyreğini satıyor: "Abi bu numara çıkar, içimden geliyor."', [
    { l: 'Al (400 ₺)', risk: { p: 0.06, ok: { cash: 12000, cat: 'yan_gelir', msg: 'Amorti değil, ikramiye! Bayram\'a baklava ısmarladın.' }, bad: { msg: 'Amorti bile çıkmadı.' } }, fx: { cash: -400 } },
    { l: 'Almam', fx: {} },
  ], { cd: 20 }),
  K('y_su_faturasi_komsu', 'kasa', [10, 16], 'Ortak sayaç', 'Yandaki tamirhaneyle su sayacı ortakmış; faturayı yarı yarıya bölmek istiyorlar ama onlar çok kullanıyor.', [
    { l: 'Ayrı sayaç taktır (2.500 ₺)', fx: { cash: -2500, cat: 'fatura', trust: 1 } },
    { l: 'Yarı yarıya öde', fx: { cash: -900, cat: 'fatura' } },
    { l: 'Kullanıma göre böl', risk: { p: 0.6, ok: { cash: -400, cat: 'fatura' }, bad: { cash: -900, cat: 'fatura', trust: -2, msg: 'Tamirci Selo bozuldu: "Hesap mı tutuyorsun komşuya?"' } } },
  ], { cd: 30 }),
  K('y_cay_ocagi', 'kasa', [8, 12], 'Çay ocağı', 'Çay ocakçısı Mesut, sahaya da sabah akşam çay getirmeyi teklif ediyor; ay sonu öde.', [
    { l: 'Anlaş', fx: { cash: -1000, huzur: 2, kantin: 2 } },
    { l: 'Kendi çaydanlığım var', fx: {} },
  ], { cd: 30 }),
  K('y_ev_tadilat', 'hayat', [10, 18], 'Evde tadilat', 'Evin kombisi arızalandı, usta "değiştirmek lazım" diyor.', [
    { l: 'Yenisini taktır (9.000 ₺)', fx: { cash: -9000, cat: 'hayat', huzur: 4 } },
    { l: 'Tamir ettir (2.500 ₺)', risk: { p: 0.6, ok: { cash: -2500, cat: 'hayat', huzur: 1 }, bad: { cash: -2500, cat: 'hayat', huzur: -4, msg: 'Tamir iki gün dayandı, yine soğuk duş.' } } },
  ], { can: 'soguk', cd: 40 }),
  K('y_sahte_para', 'kasa', [18, 23], 'Sahte para', 'Kantin kasasında bir sahte 200 ₺ çıktı. Kimden geldiği belli değil.', [
    { l: 'Kasaya para kontrol kalemi al', fx: { cash: -350, huzur: 1 }, h: '-350 ₺ (kayıp ve kalem) · bir daha olmaz' },
    { l: 'Takımlara duyur', fx: { cash: -200, trust: 1, sat: -1 } },
  ], { cd: 25 }),
  K('y_genc_issiz', 'genel', [10, 17], 'İş arayan genç', '{A}\'nın oğlu iş arıyor: "Abi ne iş olsa yaparım, okul harçlığı lazım."', [
    { l: 'Bir hafta sahada çalıştır (1.500 ₺)', fx: { cash: -1500, cat: 'maas', zemin: 4, trust: 3 } },
    { l: 'Harçlık ver, okusun (500 ₺)', fx: { cash: -500, trust: 2, huzur: 1 } },
    { l: '"Şimdilik yer yok"', fx: {} },
  ]),
  K('y_esnaf_kavgasi', 'genel', [10, 18], 'İki esnaf küs', 'Berber Orhan ile Kasap İsmet park yeri yüzünden küsmüş, ikisi de sana dert yanıyor.', [
    { l: 'İkisini kantine çağır, barıştır', risk: { p: 0.6, ok: { trust: 4, huzur: 1, msg: 'Çay üstüne çay; tokalaştılar.' }, bad: { trust: -1, msg: 'İkisi de "sen onu tutuyorsun" dedi.' } }, fx: { min: 30 } },
    { l: 'Karışma', fx: {} },
  ]),
  K('y_yagmur_cati', 'genel', [9, 16], 'Kantin çatısı akıyor', 'Dün geceki yağmurdan sonra kantinin çatısı damlatıyor, kolalar ıslanmış.', [
    { l: 'Ustaya yaptır (2.800 ₺)', fx: { cash: -2800, cat: 'bakim', huzur: 1 } },
    { l: 'Naylon ger, idare et', risk: { p: 0.5, ok: {}, bad: { cash: -1500, cat: 'kantin', msg: 'Bir koli şeker ve bisküvi ıslandı.' } } },
  ], { can: ['soguk'] }),
  K('y_hayir_carsisi', 'genel', [10, 17], 'Hayır çarşısı', 'Okul aile birliği hayır çarşısı için esnaftan bağış topluyor.', [
    { l: 'Bir maç saati bağışla', fx: { trust: 3, cash: -1000, cat: 'saha' } },
    { l: 'Nakit ver (500 ₺)', fx: { cash: -500, trust: 2 } },
    { l: 'Geç', fx: {} },
  ], { cd: 25 }),
  K('y_kredi_karti', 'kasa', [10, 17], 'Bankacı', 'Bankadan bir genç: "Abi esnafa özel kart, ilk üç ay faizsiz. Limit de yüksek."', [
    { l: 'Al, cüzdanda dursun', risk: { p: 0.5, ok: { huzur: 1, msg: 'Kartı hiç kullanmadın; sadece içini rahatlattı.' }, bad: { cash: -1500, cat: 'ceza', huzur: -2, msg: 'Kantin malını kartla aldın, ödemeyi unuttun: gecikme faizi ve kart aidatı geldi.' } } },
    { l: 'Kart borcuyla iş yürümez', fx: { huzur: 1 } },
  ], { cd: 40, min: 5 }),
  K('y_kayip_cuzdan', 'genel', [12, 22], 'Bulunan cüzdan', 'Soyunma odasında içinde 3.000 ₺ olan bir cüzdan bulundu. Kimliği yok.', [
    { l: 'Duyur, sahibine ver', risk: { p: 0.7, ok: { trust: 4, msg: 'Sahibi çıktı; bütün mahalleye anlattı.' }, bad: { trust: 1, msg: 'Kimse sahip çıkmadı; cüzdanı karakola teslim ettin.' } } },
    { l: 'Karakola teslim et', fx: { trust: 2, min: 40 } },
  ]),
  K('y_baba_saglik', 'hayat', [9, 18], 'Babanın kontrolü', 'Babanın hastane kontrolü var, seni yanında istiyor.', [
    { l: 'Götür', fx: { huzur: 5, min: 180 } },
    { l: 'Taksi ayarla (400 ₺)', fx: { cash: -400, huzur: -1 } },
  ], { cd: 25 }),
  K('y_takim_otobusu', 'genel', [11, 17], 'Servis teklifi', 'Taksici Yaşar, uzak semtlerden gelen takımlar için akşam servis yapmayı teklif ediyor; yolculardan para alacak, sana da pay verecek.', [
    { l: 'Anlaş', fx: { sat: 2, cash: 800 } },
    { l: 'İstemem', fx: {} },
  ], { cd: 30 }),
  K('y_eski_okul', 'hayat', [12, 19], 'Okul arkadaşları', 'Lise arkadaşların sınıf buluşması yapıyor, "sahanda maç yapalım, sonra yemek" diyorlar.', [
    { l: 'Saati bedava ver, sen de oyna', fx: { huzur: 5, sat: -1, min: 90 } },
    { l: 'Yarı fiyat ver', fx: { cash: 1200, cat: 'saha', huzur: 3 } },
  ], { cd: 40 }),
  K('y_belediye_park', 'genel', [10, 16], 'Belediye parkı', 'Belediye sahanın yanına çocuk parkı yapacak; esnaftan "kenar boyası" desteği istiyor.', [
    { l: 'Destek ver (2.000 ₺)', fx: { cash: -2000, trust: 5 }, h: '-2.000 ₺ · aileler sahayı sever' },
    { l: 'Teşekkür et, geç', fx: {} },
  ], { cd: 40, min: 6 }),
  K('y_gazeteci', 'genel', [11, 17], 'Yerel gazete', 'Yerel gazete "mahallenin genç esnafı" köşesi için seninle röportaj yapmak istiyor.', [
    { l: 'Konuş, fotoğraf çektir', fx: { trust: 4, min: 45 } },
    { l: 'İlan da ver (1.500 ₺)', fx: { cash: -1500, trust: 5, sat: 2, min: 45 } },
    { l: 'Sevmem böyle şeyleri', fx: {} },
  ], { cd: 30, min: 5 }),
  K('y_gece_bekci', 'genel', [21, 23], 'Mahalle bekçisi', 'Çarşı bekçisi uğradı: "Akşamları sahanın arkası karanlık, ışık bıraksan gözüm üstünde olur."', [
    { l: 'Arkaya lamba taktır (900 ₺)', fx: { cash: -900, cat: 'yatirim_tesis', huzur: 2, trust: 1 } },
    { l: 'Bekçiye çay söyle', fx: { trust: 1 } },
  ], { cd: 30 }),
  K('y_ramazan_davul', 'genel', [20, 23], 'Davulcu', 'Ramazan davulcusu bahşiş topluyor; esnaf adet olduğu üzere veriyor.', [
    { l: 'Bahşiş ver (300 ₺)', fx: { cash: -300, trust: 1, huzur: 1 } },
    { l: 'Sahaya çağır, maçta çalsın', risk: { p: 0.6, ok: { sat: 3, kantin: 1, msg: 'Davulla gol sevinci bambaşka oldu.' }, bad: { sat: -2, msg: 'Oyuncular "konsantrasyon bozuldu" dedi.' } }, fx: { cash: -300 } },
  ], { cd: 40 }),
  K('y_eski_borclu', 'kasa', [10, 18], 'Eski borçlu döndü', 'Yıllar önce babana borçlanıp kaybolan Hayri çıkageldi: "Babana borcum vardı, taksit taksit ödeyeyim."', [
    { l: 'Kabul et', fx: { cash: 3000, cat: 'alacak', trust: 1 } },
    { l: '"Babam helal etmişti"', fx: { trust: 3, huzur: 3 } },
  ], { cd: 60 }),
  K('y_araba_cekildi', 'genel', [10, 18], 'Araban çekildi', 'Bankaya girip çıkarken arabanı çekici almış. Otoparkın parası ve ceza var.', [
    { l: 'Git, öde (1.300 ₺)', fx: { cash: -1300, cat: 'ceza', min: 60, huzur: -2 } },
    { l: 'Belediyedeki tanıdığı ara', risk: { p: 0.4, ok: { cash: -300, msg: 'Ceza yazılmadı, sadece otopark parası.' }, bad: { cash: -1300, cat: 'ceza', huzur: -3, msg: 'Tanıdık izindeymiş; hem ceza hem rezillik.' } } },
  ], { cd: 30 }),
];
