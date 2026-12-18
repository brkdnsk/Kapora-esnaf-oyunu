/** Halı saha: maç akşamları, takımlar, zemin, tribün kenarı */
import { K } from './kit';

export const SAHA_SENARYO = [
  K('y_top_patladi', 'saha', [19, 23], 'Top patladı', '{T} maçının ortasında top kale direğine çarpıp patladı. Yedek top da sönük çıktı, oyuncular sana bakıyor.', [
    { l: 'Dükkândan yeni top kap (800 ₺)', fx: { cash: -800, cat: 'saha', sat: 2 } },
    { l: 'Bakkal Remzi\'den ödünç al', fx: { min: 15, sat: 1 }, h: '15 dk · bedava' },
    { l: '"Sönük topla da oynanır"', fx: { sat: -3 } },
  ]),
  K('y_kaleci_yok', 'saha', [18, 22], 'Kalecisiz takım', '{K} telefonda: "Abi kalecimiz gelmedi, sen bir yarı girsene, mahallede adın çıkar."', [
    { l: 'Eldivenleri tak, kaleye geç', risk: { p: 0.55, ok: { sat: 4, trust: 1, msg: 'İki penaltı kurtardın; {T} seni omuzlarında taşıdı.' }, bad: { sat: -1, huzur: -2, msg: 'Altı gol yedin, belin de tutuldu. Mahalle bir hafta güldü.' } }, fx: { min: 30 } },
    { l: 'Kantinci çırağı Emre\'yi gönder', fx: { sat: 1 } },
    { l: '"Abi ben işteyim"', fx: { sat: -2 } },
  ], { can: 'takim' }),
  K('y_hakem_kartlari', 'saha', [19, 23], 'Kırmızı kart tartışması', 'Kiralık hakem {T} maçında kırmızı kart gösterdi, kenar çizgisinde bağırış çağırış başladı.', [
    { l: 'Araya gir, hakemi koru', fx: { trust: 2, huzur: -1, min: 10 } },
    { l: 'Hakemi değiştir, maçı sürdür', fx: { cash: -500, cat: 'saha', sat: 2 } },
    { l: 'Kantine çekil, karışma', risk: { p: 0.5, ok: { msg: 'Kendi aralarında tatlıya bağladılar.' }, bad: { sat: -4, zemin: -2, msg: 'İş itiş kakışa döndü, kale filesi yırtıldı.' } } },
  ], { min: 4 }),
  K('y_dogum_gunu_pasta', 'saha', [19, 22], 'Sahada pasta', '{T} kaptanının doğum günü. Takım maç sonunda sahada pasta kesmek, mum üflemek istiyor.', [
    { l: 'Işıkları kıs, müzik aç', fx: { sat: 3, kantin: 1 }, h: 'memnuniyet artar · kantin canlanır' },
    { l: 'Kantinde çay ikram et (600 ₺)', fx: { cash: -600, cat: 'kantin', sat: 4, trust: 1 } },
    { l: '"Sonraki takım bekliyor"', fx: { sat: -2 } },
  ], { can: 'takim' }),
  K('y_yabanci_takim', 'saha', [11, 17], 'Turist takım', 'Otelden bir grup turist halı saha soruyor. İngilizceleri kırık, ama ellerinde döviz var.', [
    { l: 'Gündüz saatini çift fiyata ver', fx: { cash: 4500, cat: 'saha' } },
    { l: 'Normal fiyata ver, fotoğraf çekin', fx: { cash: 2500, cat: 'saha', trust: 2 } },
    { l: 'Anlaşamadık', fx: {} },
  ], { min: 5 }),
  K('y_sahaya_kopek', 'saha', [17, 22], 'Sahada köpek', 'Mahallenin sokak köpeği Karabaş maçın ortasında sahaya daldı, topu kapıp kaçtı. Herkes gülüyor.', [
    { l: 'Karabaş\'a mama koy, maskot olsun', fx: { cash: -300, sat: 2, huzur: 2 } },
    { l: 'Belediyeyi ara', fx: { sat: -1, huzur: -1 } },
    { l: 'Topu geri almaya çalış', risk: { p: 0.6, ok: { sat: 2, msg: 'Karabaş topu bıraktı, alkış koptu.' }, bad: { cash: -800, msg: 'Top delindi. Karabaş mutlu.' } } },
  ]),
  K('y_isik_sigorta', 'saha', [19, 23], 'Sigorta attı', 'Projektörlerden biri patladı, sahanın yarısı karanlıkta kaldı. {T} oyunu durdurdu.', [
    { l: 'Elektrikçiyi acil çağır (1.500 ₺)', fx: { cash: -1500, cat: 'bakim', sat: 1 } },
    { l: 'Kendin sigortayı kaldır', risk: { p: 0.7, ok: { msg: 'Işık geri geldi. Elektrikçilik de bilirmişsin.' }, bad: { cash: -2500, cat: 'bakim', huzur: -2, msg: 'Kıvılcım çaktı, pano yandı. Elektrikçi ertesi gün iki katını aldı.' } }, fx: { min: 15 } },
    { l: 'Yarım saha oynasınlar, indirim yap', fx: { cash: -700, cat: 'saha', sat: -1 } },
  ], { can: 'takim' }),
  K('y_sponsor_forma', 'saha', [12, 18], 'Formaya isim', '{T} yeni forma bastıracak. Göğsüne "{S}" yazdırmak istiyorlar, baskı parasının yarısını senden istiyorlar.', [
    { l: 'Yarısını öde (2.000 ₺)', fx: { cash: -2000, cat: 'saha', trust: 3, sat: 2 } },
    { l: 'Hepsini öde, sırtına da yazılsın (4.000 ₺)', fx: { cash: -4000, cat: 'saha', trust: 5, sat: 3 } },
    { l: '"Bütçe yok"', fx: { sat: -1 } },
  ], { can: 'takim', min: 4 }),
  K('y_kayip_yuzuk', 'saha', [20, 23], 'Kayıp nişan yüzüğü', '{K} maçtan sonra telaşla geri döndü: nişan yüzüğü halının içinde kaybolmuş. "Nişanlım beni öldürür abi!"', [
    { l: 'Feneri al, birlikte ara', risk: { p: 0.65, ok: { trust: 3, huzur: 2, msg: 'Yüzük penaltı noktasının dibinden çıktı. {K} sana sarıldı.' }, bad: { huzur: -1, msg: 'Bulamadınız. Sabah sahacı bulursa haber verecek.' } }, fx: { min: 40 } },
    { l: 'Sabah sahacıya ara(t)', fx: { trust: 1 } },
  ], { can: 'takim' }),
  K('y_ustasi_geldi', 'saha', [10, 16], 'Halı ustası', 'Eski halı saha ustası Nuri kapıda: "Zemini bir tarayayım, kumunu eşitleyeyim. Yarı fiyatına yaparım, iş yok bu ara."', [
    { l: 'Yaptır (2.200 ₺)', fx: { cash: -2200, cat: 'bakim', zemin: 14 } },
    { l: 'Pazarlık et (1.500 ₺)', risk: { p: 0.5, ok: { cash: -1500, cat: 'bakim', zemin: 12, msg: 'Nuri usta söylene söylene yaptı.' }, bad: { msg: 'Nuri usta "o paraya kum bile almam" deyip gitti.' } } },
    { l: 'Gerek yok', fx: {} },
  ]),
  K('y_cocuklar_cit', 'saha', [14, 18], 'Çitten atlayan çocuklar', 'Mahalle çocukları saha boşken çitten atlayıp top oynuyor. Biri halıyı kramponla deliyor.', [
    { l: 'Bırak oynasınlar', fx: { zemin: -3, trust: 2, huzur: 1 } },
    { l: 'Saat dörtte bir saat bedava ver, kuralla', fx: { zemin: -1, trust: 3 }, h: 'güven artar · zemin az yıpranır' },
    { l: 'Kovala, kapıya kilit vur', fx: { trust: -2 } },
  ]),
  K('y_mac_bahsi', 'saha', [19, 23], 'Kenarda iddia', 'Kenarda bekleyenler {T} maçına iddiaya giriyor, kantinin önünde para toplanıyor.', [
    { l: '"Burada kumar yok" de, dağıt', fx: { trust: 2, kantin: 0, sat: -1 } },
    { l: 'Görmezden gel', risk: { p: 0.6, ok: { kantin: 1, msg: 'Kalabalık kaldı, kantin iyi sattı.' }, bad: { trust: -4, msg: 'Zabıtaya şikâyet gitti: "Halı sahada kumar oynatılıyor."' } } },
  ], { can: 'takim', min: 5 }),
  K('y_video_cekim', 'saha', [11, 17], 'Klip çekimi', 'Mahallenin rapçisi Kral Burak yeni klibini sahada çekmek istiyor. Ekibi 15 kişi, dumanlı makinesi bile var.', [
    { l: 'Kirala (3.000 ₺)', fx: { cash: 3000, cat: 'saha', zemin: -2 } },
    { l: 'Bedava ver, sonunda sahanın adı geçsin', risk: { p: 0.4, ok: { trust: 4, sat: 3, msg: 'Klip tuttu! Gençler "klipteki saha" diye geliyor.' }, bad: { trust: 1, msg: 'Klibi 300 kişi izledi, 200\'ü Burak\'ın akrabası.' } } },
    { l: 'Gürültü olur, istemem', fx: {} },
  ]),
  K('y_veteranlar', 'saha', [10, 15], 'Emekliler maçı', 'Kahvehanenin emeklileri sabah maçı istiyor: "Yavaş oynarız evladım, dizlerimiz el vermiyor ama gönül istiyor."', [
    { l: 'Sabah saatini yarı fiyata ver', fx: { cash: 1200, cat: 'saha', trust: 3, huzur: 1 } },
    { l: 'Tam fiyat', fx: { cash: 2400, cat: 'saha' } },
  ]),
  K('y_krampon_civisi', 'saha', [19, 23], 'Çivili krampon', '{T} oyuncularından biri çivili kramponla gelmiş; halıyı söküp atıyor.', [
    { l: 'Kramponu değiştirt, dükkândan ver (400 ₺)', fx: { cash: -400, zemin: 1, sat: 1 } },
    { l: 'Uyar ama oynasın', fx: { zemin: -4 } },
    { l: 'Oyuncuyu kenara al', fx: { sat: -2, zemin: 1 } },
  ], { can: 'takim' }),
  K('y_kurumsal_dostluk', 'saha', [11, 17], 'Şirket turnuvası', 'Sanayideki üç fabrika aralarında turnuva yapmak istiyor; cumartesi sahayı yarım gün kapatmak istiyorlar.', [
    { l: 'Kabul (7.000 ₺)', fx: { cash: 7000, cat: 'saha', sat: -2, zemin: -4 }, h: '+7.000 ₺ · düzenli takımlar biraz bozulur · zemin yıpranır' },
    { l: 'Akşamları bırak, sadece öğlen (3.500 ₺)', fx: { cash: 3500, cat: 'saha', zemin: -2 } },
    { l: 'Hayır', fx: {} },
  ], { min: 6, cd: 14 }),
  K('y_takim_ayrilik', 'saha', [12, 18], 'Takım bölündü', '{T} kaptanla kalanlar diye ikiye bölündü. Kopanlar kendi saatlerini istiyor.', [
    { l: 'Yeni takıma boş saat aç', fx: { sat: 2, trust: 1 } },
    { l: 'Barıştırmaya çalış', risk: { p: 0.45, ok: { sat: 4, huzur: 1, msg: '{T} tekrar bir araya geldi; kantinde kucaklaştılar.' }, bad: { sat: -2, msg: 'Kimse kimseyi dinlemedi. İkisi de söylene söylene gitti.' } }, fx: { min: 30 } },
  ], { can: 'takim', min: 6 }),
  K('y_cimen_kokusu', 'saha', [9, 13], 'Yeni kum seferi', 'Kum kamyonu yanlışlıkla sizin kapıya fazla yük bıraktı. Şoför "geri götüremem, ucuza bırakayım" diyor.', [
    { l: 'Al, halıya ser (1.000 ₺)', fx: { cash: -1000, cat: 'bakim', zemin: 9 } },
    { l: 'Gerek yok', fx: {} },
  ]),
  K('y_yildiz_oyuncu', 'saha', [19, 23], 'Eski profesyonel', 'Eskiden 2. ligde oynamış Kemal sahaya geldi. "Ayda iki akşam gençlere ders veririm, sen de afişini as."', [
    { l: 'Afişi as, kantinde ikram et (1.000 ₺)', fx: { cash: -1000, sat: 4, trust: 2, kantin: 2 } },
    { l: '"Ayıp olur, ücretini konuşalım"', fx: { cash: -2500, sat: 5, trust: 3 } },
    { l: 'Teşekkür et', fx: {} },
  ], { min: 5 }),
  K('y_su_sizinti', 'saha', [9, 15], 'Soyunma odasında su', 'Soyunma odasının tavanından su damlıyor. Üst kattaki komşunun çamaşır makinesi patlamış.', [
    { l: 'Tesisatçıyı çağır, komşudan iste', risk: { p: 0.6, ok: { cash: -600, msg: 'Komşu masrafın çoğunu karşıladı.' }, bad: { cash: -2400, cat: 'bakim', huzur: -1, msg: 'Komşu "benden değil" dedi, masraf sende kaldı.' } } },
    { l: 'Kova koy, sonra bakarız', fx: { sat: -3 } },
  ]),
  K('y_mac_canli_yayin', 'saha', [19, 23], 'Canlı yayın', '{T} maçını telefondan canlı yayınlıyor; izleyen sayısı yükseldikçe kantin önü kalabalıklaşıyor.', [
    { l: 'Kameraya sahanın adını göster', fx: { trust: 2, kantin: 1 } },
    { l: 'Yayına kantin indirimi söyle (500 ₺)', fx: { cash: -500, kantin: 3, sat: 1 } },
    { l: 'Karışma', fx: {} },
  ], { can: 'takim' }),
  K('y_eski_kale', 'saha', [10, 17], 'Hurdacı', 'Hurdacı eski kale direklerini ve paslı demirleri almak istiyor. "Kiloyla alırım abi."', [
    { l: 'Sat (1.400 ₺)', fx: { cash: 1400, cat: 'yan_gelir' } },
    { l: 'Mahalle parkına bağışla', fx: { trust: 3, huzur: 1 } },
  ], { cd: 20 }),
  K('y_bayan_takim', 'saha', [12, 18], 'Kadın futbol takımı', 'Mahallenin kızları takım kurmuş, haftada bir akşam saat istiyorlar. "Abi bize de yer var mı?"', [
    { l: 'En iyi saati ver', fx: { trust: 4, sat: 2, huzur: 2 } },
    { l: 'Erken saat ver, ilk ay indirimli', fx: { cash: -800, trust: 5, huzur: 2 } },
    { l: 'Saatler dolu', fx: { trust: -2 } },
  ], { min: 4, cd: 25 }),
  K('y_mac_uzadi', 'saha', [20, 23], 'Uzatma istiyorlar', '{T} berabere bitti, "abi on dakika daha, penaltılara kadar" diyorlar. Sıradaki takım kapıda bekliyor.', [
    { l: 'On dakika ver, sonrakine indirim', fx: { sat: 1, cash: -300, cat: 'saha' } },
    { l: 'Sıradaki takıma sor', risk: { p: 0.5, ok: { sat: 3, msg: 'Sıradaki takım "biz de izleriz" dedi, iki takım kantinde kaynaştı.' }, bad: { sat: -2, msg: 'Sıradaki takım bozuldu: "Saatimizi yediniz."' } } },
    { l: 'Düdük çalındı', fx: { sat: -1 } },
  ], { can: 'takim' }),
  K('y_ayakkabi_dolabi', 'saha', [10, 17], 'Kilitli dolap', 'Düzenli takımlar soyunma odasına kilitli dolap istiyor; eşyalarını her hafta taşımaktan bıkmışlar.', [
    { l: 'Dolap yaptır, aylık kirala (3.000 ₺)', fx: { cash: -3000, cat: 'yatirim_tesis', sat: 4 }, h: '-3.000 ₺ · düzenli takımlar memnun' },
    { l: 'İkinci el dolap bul (1.200 ₺)', risk: { p: 0.6, ok: { cash: -1200, sat: 3, msg: 'İkinci el dolaplar iş gördü.' }, bad: { cash: -1200, sat: -1, msg: 'Kilitler bozuk çıktı, bir oyuncunun cüzdanı kayboldu.' } } },
    { l: 'Gerek yok', fx: {} },
  ], { min: 5, cd: 20 }),
  K('y_gol_cizgisi', 'saha', [19, 23], 'Gol mü değil mi?', '{T} maçında top çizgiyi geçti mi geçmedi mi diye kavga çıktı. Herkes sana bakıyor: "Abi sen gördün!"', [
    { l: '"Goldü"', risk: { p: 0.5, ok: { sat: 2 }, bad: { sat: -2, msg: 'Yenilen taraf bir hafta küs kaldı.' } } },
    { l: '"Görmedim, tekrar atın"', fx: { sat: 1, trust: 1 } },
    { l: 'Video için kamera taktırma sözü ver', fx: { trust: 1 } },
  ], { can: 'takim' }),
  K('y_su_satisi', 'saha', [17, 22], 'Sıcak akşam', 'Akşam hava çok sıcak. Oyuncular kantindeki suyu yarım saatte bitirdi.', [
    { l: 'Bakkaldan koli su getir (700 ₺)', fx: { cash: -700, cat: 'kantin', kantin: 2, sat: 2 } },
    { l: 'Çeşmeden doldursunlar', fx: { sat: -2 } },
  ], { can: ['yaz'] }),
  K('y_soguk_aksam', 'saha', [18, 22], 'Dondurucu akşam', 'Hava eksiye düştü. {T} gelmek istemiyor, "ya bir soba koyarsan" diyor.', [
    { l: 'Kenara soba koy (1.800 ₺)', fx: { cash: -1800, cat: 'yatirim_tesis', sat: 3, kantin: 2 } },
    { l: 'Bedava sıcak çay sözü ver (600 ₺)', fx: { cash: -600, cat: 'kantin', sat: 2 } },
    { l: '"Koşunca ısınırsınız"', fx: { sat: -3 } },
  ], { can: ['takim', 'soguk'] }),
  K('y_yaprak', 'saha', [9, 14], 'Yaprak yığını', 'Rüzgâr bütün sokağın yaprağını halıya taşımış. Kayganlık var, akşam maçı tehlikeli.', [
    { l: 'Kendin süpür', fx: { min: 45, zemin: 3, huzur: -1 } },
    { l: 'Çocuklara harçlık ver, süpürsünler (300 ₺)', fx: { cash: -300, zemin: 3, trust: 1 } },
    { l: 'Akşama rüzgâr alır', risk: { p: 0.5, ok: {}, bad: { sat: -3, msg: 'Biri kayıp düştü; "bu saha bakımsız" dedi.' } } },
  ], { can: 'sonbahar' }),
  K('y_bahar_temizligi', 'saha', [9, 15], 'Bahar temizliği', 'Belediye "bahar temizliği" kampanyası yapıyor; esnaf kendi önünü temizlerse tabelada adı geçecek.', [
    { l: 'Katıl, önünü boyat (1.200 ₺)', fx: { cash: -1200, trust: 4 } },
    { l: 'Sadece süpür', fx: { min: 30, trust: 1 } },
    { l: 'Vaktim yok', fx: {} },
  ], { can: 'ilkbahar', cd: 30 }),
  K('y_mac_arasi_yemek', 'saha', [19, 22], 'Lahmacun siparişi', '{T} maç sonrası 20 lahmacun ısmarlamak istiyor, "sen söyle abi, komisyonun senin" diyor.', [
    { l: 'Siparişi ver, komisyonu al', fx: { cash: 600, cat: 'kantin', sat: 2 } },
    { l: 'Kantine masa kur, burada yesinler', fx: { cash: 400, cat: 'kantin', kantin: 2, sat: 3, min: 20 } },
  ], { can: 'takim' }),
  K('y_eski_futbolcu_borc', 'saha', [12, 18], 'Eski hesap', '{K} geçen ay iki maçın parasını vermemiş, şimdi yeni saat istiyor. "Abi bu ay sıkışığım."', [
    { l: '"Önce eski hesap"', risk: { p: 0.6, ok: { cash: 4000, cat: 'saha', msg: '{K} söylene söylene borcu kapattı.' }, bad: { sat: -3, msg: '{K} "biz de başka sahaya gideriz" dedi.' } } },
    { l: 'Yeni saati ver, deftere yaz', fx: { sat: 2, trust: -1 } },
  ], { can: 'takim', min: 6 }),
  K('y_tribun_kavgasi', 'saha', [20, 23], 'Kenarda taraftar', '{T} maçını izlemeye gelen sevgililer, arkadaşlar kenarı doldurdu; ama yandaki apartman gürültüden şikâyetçi.', [
    { l: 'Seyircileri sustur', fx: { sat: -1, trust: 1 } },
    { l: 'Apartmana tatlı götür (500 ₺)', fx: { cash: -500, trust: 2, huzur: 1 } },
    { l: 'Bu saatte maç olur', risk: { p: 0.5, ok: { kantin: 1 }, bad: { trust: -3, msg: 'Apartman zabıtayı aradı.' } } },
  ], { can: 'takim' }),
  K('y_kramp', 'saha', [19, 23], 'Kramp girdi', '{T} maçında bir oyuncuya kramp girdi, yerde kıvranıyor. Kenarda kimse ne yapacağını bilmiyor.', [
    { l: 'Bacağını gerdir, buz ver', fx: { sat: 2, min: 10 } },
    { l: 'İlk yardım çantası al (900 ₺)', fx: { cash: -900, cat: 'yatirim_tesis', sat: 3, trust: 1 } },
  ], { can: 'takim' }),
  K('y_nikah', 'saha', [11, 17], 'Sahada evlilik teklifi', 'Bir genç akşam maçının sonunda sahada evlilik teklif edecek; ışıklarla kalp yapmak istiyor.', [
    { l: 'Işıkları ayarla, kantinden çiçek (800 ₺)', fx: { cash: -800, trust: 3, huzur: 3 } },
    { l: 'Işıkları ayarla', fx: { trust: 2, huzur: 2 } },
    { l: 'Saat dolu, olmaz', fx: { huzur: -1 } },
  ], { cd: 30 }),
  K('y_ucuz_saha_rakip', 'saha', [10, 16], 'Fiyat kırıcı', 'Yakındaki eski saha fiyatı 1.500 ₺\'ye indirdi. Takımlar sana da soruyor.', [
    { l: 'Hafta içi erken saatlere indirim', fx: { cash: -1500, cat: 'saha', sat: 3 } },
    { l: '"Kalite bizde" de, fiyatı koru', risk: { p: 0.55, ok: { trust: 1 }, bad: { sat: -3, msg: 'İki takım deneme için öbür sahaya gitti.' } } },
  ], { min: 8, cd: 20 }),
  K('y_okul_mac', 'saha', [9, 14], 'Okullar arası maç', 'Mahalledeki iki ortaokul aralarında maç yapacak, beden öğretmeni sabah sahayı istiyor.', [
    { l: 'Bedava ver', fx: { trust: 4, zemin: -2 } },
    { l: 'Yarı fiyat (1.200 ₺)', fx: { cash: 1200, cat: 'saha', trust: 2, zemin: -2 } },
    { l: 'Hayır', fx: { trust: -1 } },
  ]),
  K('y_kaleci_eldiven', 'saha', [17, 21], 'Kiralık eldiven', 'Takımlar sürekli kaleci eldiveni unutuyor. Toptancı 10 çift eldiveni ucuza veriyor.', [
    { l: 'Al, kirala (1.500 ₺)', fx: { cash: -1500, cat: 'yatirim_tesis', sat: 2, kantin: 2 } },
    { l: 'Gerek yok', fx: {} },
  ], { cd: 25 }),
  K('y_kar_temizligi', 'saha', [8, 14], 'Kar yağdı', 'Gece kar yağmış, halı bembeyaz. Akşam üç maç var.', [
    { l: 'Kürek al, sahacıyla temizle', fx: { min: 60, zemin: -1 } },
    { l: 'Kar temizleme ekibi (2.000 ₺)', fx: { cash: -2000, cat: 'bakim', sat: 2 } },
    { l: 'Kar topu turnuvası düzenle', risk: { p: 0.5, ok: { trust: 3, kantin: 2, msg: 'Mahalle sahaya akın etti, salep tükendi.' }, bad: { sat: -3, msg: 'Akşam takımlar ıslak halıda kaydı, şikâyet ettiler.' } } },
  ], { can: 'kis' }),
];
