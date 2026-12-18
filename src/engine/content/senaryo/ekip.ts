/** Ekip, kantin ve yan işler */
import type { GameState } from '../../types';
import { staffOf } from '../../systems/staff';
import { K } from './kit';

const has = (r: Parameters<typeof staffOf>[1]) => (s: GameState) => !!staffOf(s, r);

export const EKIP_SENARYO = [
  K('y_sahaci_izin', 'ekip', [9, 15], 'Sahacı izin istiyor', 'Sahacın köye gitmek için iki gün izin istiyor: "Annem hasta abi."', [
    { l: 'Ücretli izin ver', fx: { cash: -1200, cat: 'maas', trust: 2, huzur: 1, zemin: -3 } },
    { l: 'Ücretsiz izin ver', fx: { zemin: -3 } },
    { l: '"Şimdi olmaz, hafta sonu dolu"', risk: { p: 0.6, ok: { msg: 'Sahacı boynunu büküp kaldı.' }, bad: { zemin: -4, msg: 'Sahacı bir gün habersiz gitti.' } } },
  ], { can: has('sahaci'), cd: 20 }),
  K('y_sahaci_fikir', 'ekip', [9, 16], 'Sahacının fikri', 'Sahacın: "Abi halının altına kauçuk granül serelim, dizler ağrımaz, takımlar bayılır."', [
    { l: 'Dene (3.000 ₺)', fx: { cash: -3000, cat: 'bakim', zemin: 10, sat: 3 } },
    { l: 'Az serelim (1.200 ₺)', fx: { cash: -1200, cat: 'bakim', zemin: 5, sat: 1 } },
    { l: '"Para yok"', fx: {} },
  ], { can: has('sahaci'), cd: 20 }),
  K('y_kantinci_tarif', 'ekip', [10, 17], 'Kantincinin tostu', 'Kantinci yeni bir "maç sonu tostu" tarifi denemek istiyor; malzeme biraz pahalı.', [
    { l: 'Denesin (800 ₺)', fx: { cash: -800, cat: 'kantin', kantin: 3 } },
    { l: 'Eski menü yeter', fx: {} },
  ], { can: has('kantinci'), cd: 20 }),
  K('y_kantinci_zam', 'ekip', [10, 17], 'Kantinci zam istiyor', 'Kantinci: "Abi akşamları tek başıma koşturuyorum, biraz zam olsa."', [
    { l: 'Haftalık prim ver (1.000 ₺)', fx: { cash: -1000, cat: 'maas', kantin: 2, huzur: 1 } },
    { l: '"İşler açılınca"', risk: { p: 0.6, ok: {}, bad: { kantin: 0, sat: -2, msg: 'Kantinci akşam suratsızdı, müşteriler fark etti.' } } },
  ], { can: has('kantinci'), cd: 20 }),
  K('y_bekci_uyudu', 'ekip', [6, 9], 'Bekçi uyumuş', 'Sabah geldiğinde gece bekçisini kulübede uyurken buldun. Kapı açık kalmış.', [
    { l: 'Uyar', fx: { huzur: -1 } },
    { l: 'Yevmiyesinden kes', fx: { cash: 400, cat: 'maas', huzur: -1 } },
    { l: 'Termos çay al, gece uzun', fx: { cash: -200, trust: 1 } },
  ], { can: has('bekci'), cd: 20 }),
  K('y_usta_teklif', 'ekip', [10, 17], 'Ustaya teklif', 'Rakip galeri ustana daha yüksek yevmiye teklif etmiş. Usta sana söyledi; kararı bekliyor.', [
    { l: 'Yevmiyesini artır', fx: { cash: -1500, cat: 'maas', trust: 1 } },
    { l: 'Gönlünü al, "sen bizdensin"', risk: { p: 0.5, ok: { huzur: 1, msg: 'Usta kaldı: "Para her şey değil abi."' }, bad: { cash: -1500, cat: 'maas', msg: 'Usta yine de zam istedi; verdin.' } } },
  ], { can: has('usta'), cd: 25 }),
  K('y_sosyal_paylasim', 'ekip', [11, 18], 'Paylaşım fikri', 'Sosyal medyacın: "Haftanın golü yarışması yapalım, ödülü bir maç bedava."', [
    { l: 'Yap', fx: { cash: -1000, cat: 'saha', trust: 3, sat: 2 } },
    { l: 'Gerek yok', fx: {} },
  ], { can: has('sosyal'), cd: 20 }),
  K('y_ekip_yemek', 'ekip', [12, 15], 'Ekip yemeği', 'Çalışanlar "bir kere de beraber yemek yiyelim abi" diyor.', [
    { l: 'Kebapçıya götür (1.800 ₺)', fx: { cash: -1800, huzur: 3, sat: 1 } },
    { l: 'Sahada mangal yak (900 ₺)', fx: { cash: -900, huzur: 2, min: 60 } },
    { l: 'Sonra', fx: {} },
  ], { can: (s) => s.staff.length >= 2, cd: 20 }),
  K('y_ekip_kavga', 'ekip', [10, 18], 'Çalışanlar atıştı', 'İki çalışanın arasında "kim kimin işini yapıyor" kavgası çıktı.', [
    { l: 'İkisiyle ayrı ayrı konuş', fx: { min: 30, huzur: -1 } },
    { l: 'Görev listesi as', fx: { huzur: 1 } },
  ], { can: (s) => s.staff.length >= 2, cd: 20 }),
  K('y_kantin_tedarik', 'saha', [9, 14], 'Toptancı kampanyası', 'Toptancı bu hafta içeceklerde %20 indirim yapıyor; depo dolu olursa ay boyu kâr artar.', [
    { l: 'Depoyu doldur (3.000 ₺)', fx: { cash: -3000, cat: 'kantin', kantin: 5 } },
    { l: 'Biraz al (1.200 ₺)', fx: { cash: -1200, cat: 'kantin', kantin: 2 } },
    { l: 'Gerek yok', fx: {} },
  ], { cd: 15 }),
  K('y_kantin_bozuk', 'saha', [17, 22], 'Buzdolabı bozuldu', 'Kantinin buzdolabı akşamüstü durdu; içecekler ılınmaya başladı.', [
    { l: 'Acil servis (1.500 ₺)', fx: { cash: -1500, cat: 'bakim' } },
    { l: 'Bakkala koy, oradan getir', fx: { min: 30, kantin: 0, sat: -1 } },
    { l: 'Ilık sat', fx: { sat: -3 } },
  ]),
  K('y_kantin_tatli', 'saha', [10, 17], 'Ev yapımı kek', '{A} evde yaptığı kekleri kantinde satmak istiyor; kâr yarı yarıya.', [
    { l: 'Kabul', fx: { kantin: 3, trust: 2 } },
    { l: 'Gıda kuralları var, olmaz', fx: {} },
  ]),
  K('y_kantin_menu', 'saha', [10, 17], 'Menü panosu', 'Kantine fiyatlı menü panosu yaptırırsan takımlar ne alacağını hemen görür.', [
    { l: 'Yaptır (700 ₺)', fx: { cash: -700, kantin: 2, trust: 1 } },
    { l: 'Elle yaz', fx: { min: 15 } },
  ], { cd: 40 }),
  K('y_kantin_kart', 'saha', [18, 22], 'Kartla ödeme', 'Gençler nakit taşımıyor: "Abi POS yok mu?" Banka cihaz için komisyon istiyor.', [
    { l: 'POS al', fx: { cash: -500, kantin: 3, sat: 2 } },
    { l: 'Nakit devam', fx: { sat: -1 } },
  ], { cd: 40 }),
  K('y_kantin_cay_bedava', 'saha', [19, 23], 'Kaybeden çay ısmarlar', '{T} kantinde "kaybeden takım çay ısmarlasın" kuralı koymak istiyor; senden de bardak başı indirim.', [
    { l: 'Kabul, %10 indirim', fx: { kantin: 3, sat: 2, cash: -200, cat: 'kantin' } },
    { l: 'Fiyatlar sabit', fx: {} },
  ], { can: 'takim' }),
  K('y_yan_kasko_aracilik', 'yan', [10, 17], 'Sigorta aracılığı', 'Sigortacı, sahaya gelen oyunculara kasko teklifi verirsen her poliçeden pay vermeyi teklif ediyor.', [
    { l: 'Broşür as', fx: { cash: 1200, cat: 'yan_gelir', trust: -1 } },
    { l: 'Müşterimi rahatsız etmem', fx: { trust: 1 } },
  ], { cd: 30 }),
  K('y_yan_reklam_pano', 'yan', [10, 17], 'Reklam panosu', 'Bir reklam ajansı sahanın dış duvarına üç aylık billboard asmak istiyor.', [
    { l: 'Kirala', fx: { cash: 4500, cat: 'yan_gelir' } },
    { l: 'Duvar mahallenin, istemem', fx: { trust: 2 } },
  ], { min: 6, cd: 40 }),
  K('y_yan_otopark', 'yan', [9, 15], 'Hafta içi otopark', 'Yandaki iş hanı gündüzleri sahanın otoparkını kiralamak istiyor; araçlar akşam altıda çıkacak.', [
    { l: 'Kirala (haftalık 2.500 ₺)', fx: { cash: 2500, cat: 'yan_gelir', sat: -1 } },
    { l: 'Takımlar park yeri bulamaz', fx: {} },
  ], { cd: 20 }),
  K('y_yan_kamp', 'yan', [10, 17], 'Yaz okulu kampı', 'Bir spor kulübü sabahları sahada çocuk yaz kampı yapmak istiyor.', [
    { l: 'Sabahları ver (5.000 ₺)', fx: { cash: 5000, cat: 'saha', zemin: -4, trust: 2 } },
    { l: 'Hayır', fx: {} },
  ], { can: 'yaz', cd: 30 }),
  K('y_yan_film', 'yan', [9, 16], 'Dizi çekimi', 'Bir dizi ekibi "mahalle halı sahası" sahnesini burada çekmek istiyor. Yarım gün saha kapalı kalacak.', [
    { l: 'Kabul (8.000 ₺)', fx: { cash: 8000, cat: 'yan_gelir', zemin: -3, sat: -1 } },
    { l: 'Sadece öğlene kadar (4.000 ₺)', fx: { cash: 4000, cat: 'yan_gelir' } },
    { l: 'Hayır', fx: {} },
  ], { min: 8, cd: 45 }),
  K('y_yan_mangal', 'yan', [17, 21], 'Mangal kokusu', 'Bir takım maç sonrası sahanın arkasında mangal yakmak istiyor; dumandan komşular şikâyet edebilir.', [
    { l: 'İzin ver, kömürü kantinden alsınlar', risk: { p: 0.6, ok: { kantin: 2, sat: 3 }, bad: { trust: -3, msg: 'Komşular duman yüzünden zabıtayı aradı.' } } },
    { l: 'Olmaz', fx: { sat: -1 } },
  ]),
  K('y_yan_eski_hali', 'yan', [10, 17], 'Eski halı parçaları', 'Değişen eski halı parçalarını bir bahçıvan istiyor: "Bahçeye sererim."', [
    { l: 'Sat (800 ₺)', fx: { cash: 800, cat: 'yan_gelir' } },
    { l: 'Mahalle okuluna ver', fx: { trust: 2 } },
  ], { cd: 40 }),
  K('y_yan_forma_satis', 'yan', [12, 19], 'Forma tezgâhı', 'Bir seyyar satıcı maç saatlerinde kapıda forma ve tozluk satmak istiyor; sana da kira verecek.', [
    { l: 'Kirala', fx: { cash: 1500, cat: 'yan_gelir' } },
    { l: 'Kendi tezgâhımı açarım (2.000 ₺)', risk: { p: 0.55, ok: { cash: 1500, cat: 'yan_gelir', msg: 'Mallar tükendi, bir koli daha istedin.' }, bad: { cash: -1000, cat: 'yan_gelir', msg: 'Yarısı elde kaldı.' } }, fx: { cash: -2000 } },
    { l: 'İstemem', fx: {} },
  ], { cd: 25 }),
  K('y_yan_elektrik_sat', 'yan', [10, 16], 'Güneş paneli', 'Bir firma soyunma odasının çatısına güneş paneli kurmayı teklif ediyor. Faturayı düşürür ama pahalı.', [
    { l: 'Kur (12.000 ₺)', fx: { cash: -12000, cat: 'yatirim_tesis', trust: 2, huzur: 2 }, h: '-12.000 ₺ · uzun vadede fatura düşer' },
    { l: 'Şimdi değil', fx: {} },
  ], { min: 10, cd: 60 }),
  K('y_yan_turnuva_bileti', 'yan', [11, 18], 'Mahalle derbisi', 'Mahallenin iki köklü takımı yıllardır süren derbiyi senin sahanda oynamak istiyor; kenara seyirci gelecek.', [
    { l: 'Bilet kes (giriş 50 ₺)', fx: { cash: 3500, cat: 'saha', kantin: 3, zemin: -3 } },
    { l: 'Bedava izlesinler', fx: { trust: 4, kantin: 3, zemin: -3 } },
  ], { min: 6, cd: 30 }),
  K('y_yan_cocuk_dogum', 'yan', [11, 17], 'Çocuk doğum günü', 'Bir aile oğlunun doğum gününü sahada yapmak istiyor; pasta, balon, yirmi çocuk.', [
    { l: 'Paket yap (3.000 ₺)', fx: { cash: 3000, cat: 'saha', kantin: 2, zemin: -1 } },
    { l: 'Sadece saha (1.500 ₺)', fx: { cash: 1500, cat: 'saha' } },
  ]),
  K('y_yan_antrenor', 'yan', [10, 17], 'Kişisel antrenör', 'Bir antrenör sabahları sahada birebir ders vermek istiyor; kira yerine kazancından pay teklif ediyor.', [
    { l: 'Pay usulü', risk: { p: 0.6, ok: { cash: 2000, cat: 'yan_gelir' }, bad: { cash: 300, cat: 'yan_gelir', msg: 'Öğrenci az geldi.' } } },
    { l: 'Sabit kira (1.200 ₺)', fx: { cash: 1200, cat: 'yan_gelir' } },
  ], { cd: 25 }),
  K('y_yan_kermes', 'yan', [10, 17], 'Kermes', 'Cami derneği sahanın önünde kermes açmak istiyor; kalabalık kantine de uğrar.', [
    { l: 'Ver, elektriği de benden', fx: { cash: -300, trust: 4, kantin: 2 } },
    { l: 'Hayır', fx: { trust: -1 } },
  ], { cd: 30 }),
  K('y_ekip_kurs', 'ekip', [10, 17], 'İlk yardım kursu', 'Belediye esnafa ücretsiz ilk yardım kursu açıyor; bir gün sürecek.', [
    { l: 'Çalışanını gönder', fx: { trust: 2, sat: 1 } },
    { l: 'Kendin git', fx: { min: 240, trust: 3, huzur: 1 } },
    { l: 'Vakit yok', fx: {} },
  ], { cd: 40 }),
  K('y_ekip_dogum', 'ekip', [10, 18], 'Çalışanın bebeği oldu', 'Çalışanlarından birinin bebeği dünyaya geldi! Lokum dağıtıyor.', [
    { l: 'Hediye al (4.000 ₺)', fx: { cash: -4000, cat: 'hayat', trust: 3, huzur: 3 } },
    { l: 'Bebek arabası al (2.000 ₺)', fx: { cash: -2000, cat: 'hayat', trust: 2, huzur: 2 } },
    { l: 'Tebrik et', fx: { huzur: 1 } },
  ], { can: (s) => s.staff.length >= 1, cd: 45 }),
];
