/**
 * Günün kararı: her sabah tek bir önemli soru, sonucu ertesi sabah belli olur.
 * Kartlar veri olarak yazılır. Riskli seçeneğin ihtimali oyuncunun işine bağlıdır (memnuniyet, güven, zemin...),
 * ipucunda da o yazar: iyi bakan kazanır, körlemesine kumar değildir.
 */
import type { GameState } from '../types';
import { galleryOpen } from '../systems/gallery';
import { quality } from '../systems/pitch';

export interface KFx { cash?: number; trust?: number; sat?: number; huzur?: number; zemin?: number; /** kantin canlanması (gün) */ kantin?: number }
export type Dayanak = 'memnuniyet' | 'guven' | 'zemin' | 'kantin' | 'kalite' | 'sans';
export interface KOpt {
  l: string;
  /** İpucunda yazan kısa sonuç beklentisi */
  h: string;
  /** Hemen ödenen para */
  cost?: number;
  /** Neye bağlı olduğu ve kaydırma (+ kolay, - zor). Yoksa sonuç kesindir. */
  p?: [Dayanak, number?];
  ok: [string, KFx];
  bad?: [string, KFx];
}
export interface Karar { id: string; title: string; text: string; opts: KOpt[]; min?: number; can?: (s: GameState) => boolean }

const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
export const dayanakDeger = (s: GameState, d: Dayanak) =>
  Math.round(d === 'memnuniyet' ? s.satisfaction : d === 'guven' ? s.trust : d === 'zemin' ? s.pitch.facilities.zemin.condition : d === 'kantin' ? s.pitch.facilities.kantin.condition : d === 'kalite' ? quality(s) : 50);
export const ihtimal = (s: GameState, o: KOpt) => (o.p && o.bad ? clamp(0.2 + dayanakDeger(s, o.p[0]) / 140 + (o.p[1] ?? 0), 0.15, 0.9) : 1);

export const KARARLAR: Karar[] = [
  {
    id: 'deneme', title: 'Postaneciler deneme maçı istiyor',
    text: 'Postanede çalışan on dört kişi kendine yeni saha arıyor. Kaptanları kapıda: "Bu akşam bir deneyelim, beğenirsek hep geliriz." Bu maçı kaça yazacaksın?',
    opts: [
      { l: 'Yarı fiyatına oynasınlar', h: 'az kazanç, iyi bir başlangıç', ok: ['Postaneciler sahadan memnun ayrıldı. "Yine geliriz" deyip parayı da bıraktılar.', { cash: 1200, sat: 2 }] },
      { l: 'Tam fiyat, ama yanlarında duracağım', h: 'beğenirlerse çok kazandırır', p: ['memnuniyet', 0.1], ok: ['Maç boyunca su taşıdın, top topladın. Paranın üstünü almadılar, güvenini de kazandın.', { cash: 2600, sat: 1, trust: 1 }], bad: ['Soğuk duşu görünce söylendiler, paranın yarısını verip gittiler.', { cash: 900, sat: -1 }] },
      { l: 'İlk maç benden', h: 'bugün para yok, adın duyulur', ok: ['Bedava maçı bütün postaneye anlatmışlar. Mahallede adın iyi geçiyor.', { trust: 3, sat: 3 }] },
    ],
  },
  {
    id: 'erken_bilet', title: 'Boş saatler ne olacak?', min: 2,
    text: 'Bazı akşamlar bir saat boş kalıyor, ışıklar boşa yanıyor. Cemil diyor ki: "Boş saate ya indirim yazalım ya da liseye haber salalım." Hangisi?',
    opts: [
      { l: 'Boş saate indirim yaz', h: 'küçük ama kesin gelir', ok: ['İndirimi gören bir apartman takımı son anda geldi. Az kazandın ama saha boş kalmadı.', { cash: 1100 }] },
      { l: 'Liseye haber sal', h: 'tutarsa kantin de coşar', p: ['kantin', 0.05], ok: ['Yirmi öğrenci birden geldi. Sahadan çok kantin kazandı.', { cash: 1900, kantin: 2 }], bad: ['Öğrencilerin sınavı varmış, üç kişi gelip kola içti.', { cash: 200 }] },
      { l: 'Boş kalsın, çimi dinlendir', h: 'para yok, zemin toparlar', ok: ['Cemil boş saatte zemini taradı. Sabah gelenler farkı gördü.', { zemin: 7, sat: 1 }] },
    ],
  },
  {
    id: 'vitrin', title: 'Vitrini nasıl açalım?', min: 3, can: (s) => galleryOpen(s),
    text: 'Galerinin camı dayından beri silinmemiş. Yoldan geçen içeride araba olduğunu bile fark etmiyor. Bugün ilk izlenimi sen vereceksin.',
    opts: [
      { l: 'Camı kendin sil, tabelayı düzelt', h: 'bedava, güven kazandırır', ok: ['Komşular seni elinde bezle görünce selam verdi. Dayının dükkânı yine esnaf dükkânına benzedi.', { trust: 3 }] },
      { l: 'Işıklı tabela kirala', cost: 1200, h: 'tutarsa müşteri çeker', p: ['guven', 0.15], ok: ['Tabelayı gören iki kişi içeri girip araba sordu, biri ekspertiz için ön ödeme bıraktı.', { cash: 3400, trust: 1 }], bad: ['Tabela gece yarısı cızırdayıp söndü. Kiralayan "nem yapmış" dedi, parayı da vermedi.', { trust: -1 }] },
      { l: 'Kapıya bedava çay koy', cost: 300, h: 'ucuz, sohbet getirir', ok: ['Çaya gelen emekliler akşama kadar oturdu; mahallenin bütün haberini öğrendin.', { trust: 2, huzur: 4 }] },
    ],
  },
  {
    id: 'dugun', title: 'Aynı akşama düğün ve maç', min: 4,
    text: 'Terzi Necmi kızının kınası için sahanın yarısını istiyor. O akşam takımlar da var. İkisi birden zor, biri kırılacak.',
    opts: [
      { l: 'Maçlar kalsın, Necmi\'ye bahçeyi ver', h: 'orta yol', ok: ['Kına bahçede, maç sahada geçti. İki taraf da idare etti, Necmi zarfa bir şeyler koymuş.', { cash: 900, trust: 1 }] },
      { l: 'Sahayı kınaya ver', h: 'güven artar, takımlar bozulabilir', p: ['memnuniyet', 0.05], ok: ['Takım kaptanları kınada halaya bile girdi. Necmi seni bütün çarşıya anlatıyor.', { cash: 1600, trust: 4 }], bad: ['Kına güzel geçti ama kapıda kalan takım bağırıp çağırdı.', { cash: 1600, trust: 2, sat: -4 }] },
      { l: 'Olmaz de, maç önce gelir', h: 'takımlar sevinir, esnaf kırılır', ok: ['Takımlar "adam sözünde durdu" dedi. Necmi ise dükkânın önünden selamsız geçti.', { cash: 1400, sat: 2, trust: -2 }] },
    ],
  },
  {
    id: 'toptan_top', title: 'Toptancı yirmi top getirdi', min: 4,
    text: 'Bir toptancı kamyonetin arkasını açtı: yirmi maç topu, fiyat yarıdan ucuz. "Akşama kalmaz" diyor. Toplar gerçekten iyi mi, belli değil.',
    opts: [
      { l: 'Yalnız üç tane al, dene', cost: 600, h: 'az para, az risk', ok: ['Üçü de sağlam çıktı. Takımlar yeni topu sevdi, ikisini de kendileri satın aldı.', { cash: 1100, sat: 1 }] },
      { l: 'Hepsini al, takımlara sat', cost: 3000, h: 'iyi çıkarsa iki katı döner', p: ['guven', 0.05], ok: ['Takımlar topları kapış kapış aldı. Toptancının telefonunu da sakladın.', { cash: 6200, sat: 1 }], bad: ['Yarısının dikişi ilk maçta açıldı. Kalanı ucuza elden çıkardın.', { cash: 1400, sat: -2 }] },
      { l: 'Kaynağını sor, gönder', h: 'para yok, içi rahat', ok: ['Toplar çalıntıymış, akşam polis yan sokağı dolaştı. Esnaf "iyi ki almamış" dedi.', { trust: 3 }] },
    ],
  },
  {
    id: 'cemil_fikir', title: 'Cemil\'in bir fikri var', min: 4, can: (s) => s.staff.some((x) => x.name === 'Cemil'),
    text: 'Cemil kasketini çıkardı: "Kale arkasındaki çukuru kendim doldururum. Kum parasını ver, bir de bu gece bana bırak." Ustaya yaptırmak daha pahalı ama garantili.',
    opts: [
      { l: 'Cemil\'e güven', cost: 500, h: 'ucuz, emeğine kalmış', p: ['zemin', 0.25], ok: ['Çukur dümdüz olmuş. Cemil sabah kapıda gururla bekliyordu.', { zemin: 14, sat: 2 }], bad: ['Kum yağmur gibi dağılmış, çukur yarım kalmış. Cemil başını öne eğdi.', { zemin: 3 }] },
      { l: 'Usta çağır', cost: 1700, h: 'pahalı, garantili', ok: ['Usta bir saatte bitirdi. Zemin toparladı ama Cemil biraz alındı.', { zemin: 16 }] },
      { l: 'Şimdilik üstünü kapat', h: 'bedava, iz bırakır', ok: ['Üstüne halı serdiniz. İdare etti ama kaleciler söylendi.', { zemin: -2, sat: -1 }] },
    ],
  },
  {
    id: 'rakip_afis', title: 'Rakip saha afiş asmış', min: 5,
    text: 'İki sokak ötedeki saha bütün direklere afiş asmış: "Mahallenin en ucuzu". Takımlar telefonda bunu soruyor. Bugün nasıl cevap vereceksin?',
    opts: [
      { l: 'Takım kaptanlarını tek tek ara', h: 'emek ister, işe yarar', ok: ['Kaptanlar aranmayı beklemiyordu. İkisi "bizim yerimiz belli" dedi.', { sat: 3, trust: 1 }] },
      { l: 'Sen de afiş bastır: "En bakımlısı"', cost: 1000, h: 'sahan iyiyse geri döner', p: ['kalite', 0.15], ok: ['Gelenler sahaya bakıp hak verdi. İki yeni takım parasını peşin bıraktı.', { cash: 3400, sat: 1 }], bad: ['Gelen takım soyunma odasını görünce afişi sana gösterip güldü.', { sat: -2 }] },
      { l: 'Rakibe çaya git', h: 'güven işi', ok: ['Adam çayı görünce yumuşadı. "Fiyat kırmayalım, ikimiz de batarız" dedi, dolu saatinden sana bir takım yolladı.', { trust: 2, cash: 700 }] },
    ],
  },
  {
    id: 'kantin_yeni', title: 'Kantine yeni ne koyalım?', min: 4,
    text: 'Maçtan çıkan "abi yiyecek bir şey yok mu" diyor. Tezgâhta tek boş göz var. Bugün oraya ne koyacağına sen karar ver.',
    opts: [
      { l: 'Ev yapımı poğaça', cost: 400, h: 'ucuz, sağlam satış', ok: ['Tepsi maç bitmeden boşaldı. Yapan teyze yarın iki tepsi getirecek.', { cash: 1100, sat: 1 }] },
      { l: 'Döner tezgâhı kirala', cost: 1800, h: 'kantin düzgünse çok satar', p: ['kantin', 0.05], ok: ['Kokuyu alan sokaktan bile geldi. Kantinin böylesini görmemişti.', { cash: 4600, kantin: 2 }], bad: ['Tezgâh geç geldi, döner pişene kadar takımlar dağıldı.', { cash: 700 }] },
      { l: 'Boş gözü mahalle kitaplığı yap', h: 'para yok, gönül var', ok: ['Çocuklar maç beklerken kitap karıştırdı. Öğretmen Sevim Hanım bizzat teşekküre geldi.', { trust: 3, huzur: 3 }] },
    ],
  },
  {
    id: 'gece_isik', title: 'Komşu ışıktan şikâyetçi', min: 5,
    text: 'Üst kattaki Hilmi Bey elinde dilekçeyle geldi: "Projektör yatak odama vuruyor. Ya çözersin ya belediyeye giderim." Akşam yine maç var.',
    opts: [
      { l: 'Işığın açısını değiştir', cost: 700, h: 'küçük masraf, kapanır', ok: ['Elektrikçi yarım saatte çevirdi. Hilmi Bey balkondan el salladı.', { trust: 2 }] },
      { l: 'Gönlünü al, bu gece idare etsin de', h: 'güvenin yüksekse yeter', p: ['guven', 0.1], ok: ['Hilmi Bey "senin hatırına" dedi, dilekçeyi yırttı.', { trust: 3 }], bad: ['Hilmi Bey dilekçeyi vermiş. Belediyeden uyarı ve küçük bir masraf geldi.', { cash: -1300, trust: -1 }] },
      { l: 'Son maçı erken bitir', h: 'gelir azalır, mahalle sever', ok: ['Son maç erken bitti, takım biraz söylendi. Apartman ilk kez rahat uyumuş.', { trust: 3, sat: -2 }] },
    ],
  },
  {
    id: 'genc_yetenek', title: 'Duvarın üstündeki çocuk', min: 5,
    text: 'Bir çocuk üç akşamdır duvarın üstünden maç izliyor. Cemil topu attı, çocuk göğsüyle alıp vole çaktı. Herkes sustu. Ne yapalım?',
    opts: [
      { l: 'Kapıyı aç, gelsin oynasın', h: 'para yok, mahalle sever', ok: ['Çocuk takımlardan birinin yedeği oldu bile. Annesi bir tencere sarma yolladı.', { trust: 2, huzur: 4, sat: 1 }] },
      { l: 'Küçük bir gösteri maçı kur', cost: 600, h: 'seyirci gelirse kazandırır', p: ['memnuniyet', 0.1], ok: ['Duvarın dibi doldu taştı. Kantin bir akşamda iki günlük sattı.', { cash: 2600, sat: 2, kantin: 1 }], bad: ['Gösteriye beş kişi geldi. Çocuk yine de çok mutlu oldu.', { cash: 200, huzur: 2 }] },
      { l: 'Kulüpten tanıdığına haber ver', h: 'sonu belirsiz, güzel bir iş', p: ['guven', 0.05], ok: ['Antrenör gelip izledi, çocuğu seçmelere yazdırdı. Sana da teşekkür için malzeme yolladı.', { trust: 4, cash: 900 }], bad: ['Tanıdığın "bakarız" dedi, bir daha aramadı.', { huzur: -2 }] },
    ],
  },
  {
    id: 'komsu_dukkan', title: 'Bakkal Remzi borç istiyor', min: 6,
    text: 'Bakkal Remzi sessizce içeri girdi: "Toptancı kapıda, iki gün sonra elim genişleyecek. Bana 2.000 verir misin?" Remzi borcuna sadıktır ama dükkânı da sıkışık.',
    opts: [
      { l: 'Yarısını ver, dönmese de olur', cost: 1000, h: 'az para, çok güven', ok: ['Remzi yarısını sabah getirdi, "hakkını yemem" dedi. Bütün sokak duymuş.', { cash: 500, trust: 4 }] },
      { l: 'Tamamını ver', cost: 2000, h: 'güvendiğin esnaf döner', p: ['guven', 0.3], ok: ['Remzi parayı bir koli çayla birlikte getirdi. Artık ne lazımsa kapısı açık.', { cash: 2700, trust: 4 }], bad: ['Remzi başı önde geldi, ancak yarısını toplayabilmiş.', { cash: 1000, trust: 2 }] },
      { l: 'Kusura bakma, ben de sıkışığım', h: 'para cepte, gönül kırık', ok: ['Remzi "canın sağ olsun" dedi ama çayına şeker koymadı.', { trust: -2 }] },
    ],
  },
  {
    id: 'forma_unut', title: 'Unutulan çanta', min: 5,
    text: 'Soyunma odasında bir spor çantası kalmış. İçinde yepyeni kramponlar ve üstünde isim yok. Üç takımdan biri olmalı.',
    opts: [
      { l: 'Üç takımı da ara', h: 'zaman alır, doğru olan', ok: ['Çanta Tornacılar\'dan birininmiş. Adam teşekkür için takımca çay ısmarladı, hepsini de senin kantininden aldı.', { cash: 700, trust: 2, sat: 1 }] },
      { l: 'Mahalle grubuna fotoğrafını koy', h: 'duyulur, karışabilir', p: ['guven', 0.1], ok: ['Fotoğrafı elli kişi paylaştı. Çanta sahibini, sahan da yeni takımları buldu.', { cash: 1800, trust: 2 }], bad: ['Dört kişi birden "benim" dedi. Kapıda tatsızlık çıktı.', { sat: -2 }] },
      { l: 'Dolaba koy, soran olursa verirsin', h: 'uğraştırmaz', ok: ['Sahibi iki gün aramış, sonunda sordu. "Bir haber verseydiniz" dedi.', { sat: -1 }] },
    ],
  },
  {
    id: 'belgesel', title: 'Yerel kanal çekime geliyor', min: 7,
    text: 'Yerel kanaldan aradılar: "Mahalle sahaları diye program yapıyoruz, yarın sabah yayında." Bugün çekecekler. Onlara neyi göstereceksin?',
    opts: [
      { l: 'Olduğu gibi göster', h: 'dürüst, kesin', ok: ['Eski sahayı ve dayının hikâyesini anlattın. İzleyenler samimi buldu.', { trust: 3, sat: 1 }] },
      { l: 'Akşam maçını çektir', h: 'zemin iyiyse şahane görünür', p: ['zemin', 0.1], ok: ['Yayında saha pırıl pırıl çıktı. Sabahtan beri telefon susmuyor.', { cash: 3200, sat: 2 }], bad: ['Tam çekimde forvet çukura takılıp düştü. Kanal onu üç kez gösterdi.', { sat: -3 }] },
      { l: 'Yalnız kantinde konuş', cost: 300, h: 'güvenli, kantine yarar', ok: ['Spiker ekranda tostunu bitirdi. Bugün herkes ondan istiyor.', { cash: 900, kantin: 2 }] },
    ],
  },
  {
    id: 'pazar_turu', title: 'Sabahın köründe pazar', min: 9, can: (s) => galleryOpen(s),
    text: 'Eski galerici Şakir aradı: "Yarın gün doğmadan şehir dışı pazara iniyorum. Bana parça parası ver, dönüşte paylaşırız ya da kendin gel."',
    opts: [
      { l: 'Az para ver', cost: 1500, h: 'küçük ortaklık', ok: ['Şakir iki takım jant kapatmış, satıp payını getirdi.', { cash: 2300 }] },
      { l: 'Büyük ortak ol', cost: 5000, h: 'çarşı seni tanıyorsa iyi döner', p: ['guven', 0.1], ok: ['Şakir hurda diye satılan şanzımanı sağlam çıkardı. Payın büyük geldi.', { cash: 9200, trust: 1 }], bad: ['Pazar kesat geçmiş. Şakir mazotu düşüp kalanı getirdi.', { cash: 3000 }] },
      { l: 'Bu işlere girmem de', h: 'para cepte', ok: ['Şakir gülüp geçti. Sen de sabah uykunu aldın.', { huzur: 4 }] },
    ],
  },
  {
    id: 'sakat_kaleci', title: 'Kalecisiz kalan takım', min: 6,
    text: 'Hastane FK\'nın kalecisi bileğini burkmuş, akşam iddialı maçları var. Kaptan soruyor: "Ya kaleci bul ya maçı iptal edelim."',
    opts: [
      { l: 'Eldivenleri kendin giy', h: 'yorucu, unutulmaz', p: ['sans', 0.1], ok: ['Son dakikada penaltı kurtardın. Adın bir gecede efsane oldu.', { cash: 1200, sat: 4, trust: 1 }], bad: ['Altı gol yedin ama kimse kızmadı. Belin üç gün ağrıyacak.', { cash: 1200, sat: 1, huzur: -4 }] },
      { l: 'Komşu takımdan kaleci kirala', cost: 500, h: 'maç kurtulur', ok: ['Kiralık kaleci işini yaptı, maç oynandı, para kasada.', { cash: 1800, sat: 1 }] },
      { l: 'İptal et, geçmiş olsun de', h: 'gelir yok', ok: ['Takım kalecisiyle hastanede oturdu. Anlayışın için sağ ol dediler.', { trust: 1 }] },
    ],
  },
  {
    id: 'emekli_kupa', title: 'Emekliler Kupası', min: 8,
    text: 'Kahvedeki emekliler tutturdu: "Biz de turnuva isteriz, yürüyerek futbol!" Kazanana kupa lazım, bir de sağlıkçı. Sabah saatleri zaten boş.',
    opts: [
      { l: 'Küçük kur, kupayı evden getir', cost: 300, h: 'keyifli, ucuz', ok: ['Kupa dayının eski bowling kupasıydı. Kazananlar sokakta tur attı.', { cash: 900, trust: 3 }] },
      { l: 'Büyük kur, ilan ver', cost: 1800, h: 'mahalle seviyorsa dolar', p: ['guven', 0.15], ok: ['Torunlar tribünü doldurdu. Eczane sponsor bile oldu.', { cash: 4400, trust: 3, huzur: 2 }], bad: ['Sabah yağmur çiseledi, yarısı evden çıkmadı.', { cash: 900, trust: 1 }] },
      { l: 'Kahvede tavla turnuvası öner', h: 'masrafsız', ok: ['Emekliler biraz küstü ama tavlada barıştılar.', { trust: 1 }] },
    ],
  },
  {
    id: 'elektrik_kesinti', title: 'Yarın elektrik kesilecek mi?', min: 7,
    text: 'Mahallede söylenti var: gece şebeke bakımı yapılacakmış. Kesilirse son iki maç karanlıkta kalır. Kimse tam bilmiyor.',
    opts: [
      { l: 'Jeneratör kirala', cost: 1100, h: 'masraf kesin, maç garanti', ok: ['Elektrik iki saat gitti, mahallede yanan tek yer senin sahandı. Fazladan bir takım da geldi.', { cash: 2100, sat: 3 }] },
      { l: 'Söylentiye aldırma', h: 'kesilmezse hiç masraf yok', p: ['sans', -0.05], ok: ['Bakım başka mahalledeymiş. Boşuna telaş etmedin.', { cash: 800, huzur: 2 }], bad: ['Işıklar maçın ortasında gitti. İki takımın parasını iade ettin.', { cash: -1800, sat: -3 }] },
      { l: 'Maçları erkene al', h: 'biraz karışıklık', ok: ['Bir takım yetişemedi, diğerleri oynadı. Kimse karanlıkta kalmadı.', { cash: 300, sat: -1, trust: 1 }] },
    ],
  },
  {
    id: 'eski_musteri', title: 'Dayının eski müşterisi', min: 6,
    text: 'Yaşlı bir adam eski bir fişle geldi: "Dayın bana yıllar önce on maç söz vermişti, dördü kaldı." Fişteki imza dayına benziyor, tarih okunmuyor.',
    opts: [
      { l: 'İki maçta anlaş', h: 'orta yol', ok: ['Adam iki maça razı oldu, torununu da getirdi. Torun kantini talan etti.', { cash: 600, trust: 2 }] },
      { l: 'Dört maçı da ver', h: 'söz sözdür', ok: ['Adam gözleri dolarak sarıldı. Çarşıda "dayısının yeğeni" diye anlatıyorlar.', { trust: 5, sat: 1, cash: -500 }] },
      { l: 'Önce dayını ara', h: 'gerçek ortaya çıkar', p: ['sans'], ok: ['Dayın kahkahayı bastı: "O fişi ben ona şakasına yazdım!" Adam da güldü, tam para ödedi.', { cash: 2300, trust: 1 }], bad: ['Dayın "verdim tabii, sorulur mu" dedi. Adam kapıda beklediğine alındı.', { trust: -2 }] },
    ],
  },
  {
    id: 'soyunma_boya', title: 'Soyunma odası duvarı', min: 8,
    text: 'Soyunma odasının duvarı dökülüyor. Bir sokak ressamı geldi: "Malzemeyi ver, buraya öyle bir duvar yapayım ki herkes fotoğraf çeksin."',
    opts: [
      { l: 'Düz beyaza boyat', cost: 700, h: 'sade, temiz', ok: ['Oda ferahladı. Kimse konuşmadı ama kimse şikâyet de etmedi.', { sat: 3 }] },
      { l: 'Ressama güven', cost: 1200, h: 'tutarsa herkes konuşur', p: ['sans', 0.12], ok: ['Duvarda dev bir röveşata var. Takımlar önünde fotoğraf kuyruğuna girdi.', { cash: 3100, sat: 4 }], bad: ['Duvarda ne olduğu belli değil. Cemil "ahtapot mu o" dedi.', { sat: 1 }] },
      { l: 'Takımlar kendi imzasını atsın', cost: 200, h: 'ucuz, bağ kurar', ok: ['Her takım duvara adını yazdı. Artık bura biraz da onların.', { sat: 2, trust: 1 }] },
    ],
  },
  {
    id: 'yagmur_ortu', title: 'Kara bulutlar', min: 9,
    text: 'Dizleri ağrıyan Cemil ufka baktı: "Gece yağar bu." Hava raporu açık diyor. Zemini örtmek masraf, örtmemek risk.',
    opts: [
      { l: 'Cemil\'in dizine güven, ört', cost: 600, h: 'masraf kesin', ok: ['Sabah her yer çamur, bir tek senin sahan kuru. Yandaki sahanın takımı sana geldi.', { cash: 1700, zemin: 4 }] },
      { l: 'Rapora güven', h: 'yağmazsa bedava', p: ['sans', 0.05], ok: ['Gökyüzü pırıl pırıldı. Cemil dizini ovuşturup sustu.', { huzur: 3, cash: 500 }], bad: ['Gece sağanak indi. Zemin su topladı, Cemil "demiştim" bile demedi.', { zemin: -9, sat: -1 }] },
      { l: 'Yalnız kale önlerini ört', cost: 200, h: 'yarım çözüm', ok: ['Kale önleri kurtuldu, orta saha biraz yumuşadı.', { zemin: 2 }] },
    ],
  },
  {
    id: 'fotograf', title: 'Eski takım fotoğrafı', min: 10,
    text: 'Depoda çerçeveli bir fotoğraf buldun: dayın otuz yıl önce, elinde kupa. Arkasında bir not: "Bu kadroyu bir daha topla." Adamların çoğu hâlâ mahallede.',
    opts: [
      { l: 'Fotoğrafı kapıya as', h: 'bedava, içten', ok: ['Görenler durup birbirini gösterdi. Kapının önü anı doldu.', { trust: 3, huzur: 3 }] },
      { l: 'Eski kadroyu topla, maç yap', cost: 1500, h: 'gelirlerse büyük gece', p: ['guven', 0.15], ok: ['Yirmi iki kişinin on dokuzu geldi. Dayın gözyaşını kasketiyle sildi, tribün ayakta alkışladı.', { cash: 4100, trust: 4, huzur: 5 }], bad: ['Yedi kişi gelebildi. Minyatür kale maç yapıp çay içtiniz.', { cash: 500, trust: 2, huzur: 3 }] },
      { l: 'Dayına hediye et', cost: 200, h: 'gönül işi', ok: ['Dayın fotoğrafa uzun uzun baktı. Sonra cebine bir zarf sıkıştırdı.', { cash: 1200, huzur: 4 }] },
    ],
  },
  {
    id: 'aracsiz_gelin', title: 'Gelin arabası lazım', min: 8, can: (s) => galleryOpen(s) && s.gallery.vehicles.some((v) => v.status === 'stokta'),
    text: 'Berber Orhan nefes nefese geldi: "Oğlanın düğünü bugün, gelin arabası yolda kaldı! Galeriden bir araba versen, akşama getiririm."',
    opts: [
      { l: 'Sen kullan, gelini sen taşı', h: 'yorucu, güvenli', ok: ['Kornayla bütün mahalleyi dolaştın. Orhan bahşişi zorla cebine koydu.', { cash: 1300, trust: 2, huzur: -1 }] },
      { l: 'Anahtarı ver', h: 'para iyi, çizik riski', p: ['sans', 0.15], ok: ['Araba süslü püslü ve tertemiz döndü. Düğünde herkes "nereden aldınız" diye sormuş.', { cash: 3000, trust: 2 }], bad: ['Araba döndü ama kapıda bir çizik var. Boyacı parasını sen verdin.', { cash: -900, trust: 1 }] },
      { l: 'Veremem, satılık o', h: 'risk yok, gönül kırık', ok: ['Orhan taksiyle halletti. Bir dahaki tıraşın biraz sessiz geçecek.', { trust: -2 }] },
    ],
  },
];
export const KARAR_BY_ID: Record<string, Karar> = Object.fromEntries(KARARLAR.map((k) => [k.id, k]));
