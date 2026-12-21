import { useState } from 'react';
import { BookMarked, BookOpen, Building2, CalendarClock, Car, CloudSun, Gift, Goal, Infinity, HandCoins, Lightbulb, Shield, Store, Target, Trophy, Users, Warehouse, X } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { Ico } from './icons';

const HOWTO: { icon: LucideIcon; title: string; text: string }[] = [
  { icon: Target, title: 'Amaç', text: 'Batmadan büyü. Oyun 30. günde bitmez; yalnızca iki senet protesto olursa ya da esnaf güvenin sıfırlanırsa biter. Bölümler hedeftir: ilki 30. günü net durumun artıda atlatmak, sonrakiler daha büyük net ve dükkân, şube, kulüp şartları. Hedef tuttuğu gece bölüm tamamlanır; puan, dayıdan hediye ve sandık gelir. Her 30 günde mevsim döner, kira zamlanır ve yeni senetler gelir.' },
  { icon: CalendarClock, title: 'Bir gün', text: 'Gün 08:00\'de açılır, 24:00\'te kapanır. Saat kendiliğinden akar; karar kartı çıkınca durur. Acelen varsa sağ alttaki "Günü bitir" ile hızlandır; kararlarda yine durur. Ama hızlı geçerken dükkânın başında değilsin: kapıya gelen müşteri, telefonla arayan takım (rezervasyon "Bana sor" ise) ve maç sonu teklifleri kaçar, gün sonu raporunda yazar. Gece senetler kasadan ödenir.' },
  { icon: Goal, title: 'Halı saha', text: 'Asıl para akşam 19–24 arası maçlardan gelir; ek tesislere yatırım yaptıkça 18:00, 17:00 ve 16:00 maçları da açılır. Saat fiyatını mahalleye göre ayarla; çok pahalıysa takımlar gelmez. Zemin ve soyunma odası bakımı memnuniyeti, memnuniyet de rezervasyonları belirler.' },
  { icon: Users, title: 'Mahalle takımları ve lig', text: 'Rezervasyonların çoğu tanıdık mahalle takımlarından gelir. Her takımın kaptanı, huyu (sadık, pazarlıkçı, kantinci, asabi, veresiyeci, titiz) ve sadakati var; sadakat yükselirse sabit olmak ister, düşerse küsüp gider. Sahanın altındaki Lig simgesinden Mahalle Ligi kurarsın: 6 takım 15 akşam boyunca senin sahanda oynar, katılım ücreti öder, kantini doldurur.' },
  { icon: Target, title: 'Penaltı gecesi', text: 'Her Cuma 20:00–23:30 arası alttaki düğmeden açılır. Mahalle gençleri giriş ücreti öder, açılış şovu senden: beş penaltı. Nişangâhı doğru anda durdur; kaleci seni okur, hep aynı köşeye vurma. Attığın her gol kantini ve memnuniyeti artırır.' },
  { icon: Target, title: 'Frikik videosu', text: 'Haftada bir, 10:00–18:00 arası. Üç frikik: önce yönü, sonra gücü durdur. Az vurursan baraj, çok vurursan üst direk; kaleci ortayı tutar. Her gol videoyu yayar: üç gün sahaya talep %7 artar, iki gol ve üstü galeriye de alıcı getirir.' },
  { icon: Target, title: 'Hakem düdüğü', text: 'Sahada kavga çıkınca kartta "Düdüğü al" seçeneği var. Altı pozisyon gelir, her birine dört saniyede karar verirsin. 5–6 doğru: memnuniyet ve güven artar; 2 ve altı: saha karışır.' },
  { icon: Target, title: 'Okul tanıtımı', text: 'Futbol okulu kurduysan hafta sonu 10:00–14:00 arası açılır. Top yeşil bölgeye inince dokun, yere düşürme. Her 6 sektirme o hafta okula bir çocuk daha getirir (en çok 6).' },
  { icon: Infinity, title: 'Haftanın hedefleri', text: 'Her hafta üç hedef çıkar (sahanın altındaki Görevler simgesinde): net durumu büyütmek, maç, kantin, araç satışı ya da güven. Her biri para ve puan verir; üçü birden sandık.' },
  { icon: Gift, title: 'Haftalık sandık ve süsler', text: 'Bir haftada en az 3 gün günün üç işini bitirirsen hafta sonunda sandık kazanırsın. Sandıktan forma rengi, deseni, bayrak, pankart ve arma çıkar. Sahanın sağ altındaki fırça düğmesinden formayı, bayrakları ve pankart yazısını değiştirirsin. Süsler kozmetiktir ve bütün oyunlarda kalır.' },
  { icon: CloudSun, title: 'Mevsimler', text: 'Her 30 günde bir mevsim döner: ilkbahar, yaz, sonbahar, kış. Yazın akşamlar dolar ama gündüz sıcakta kimse oynamaz; kışın çatısız sahaya takım az gelir ve kar yağabilir. Çatı ve ısıtma kışın kendini fazlasıyla öder.' },
  { icon: Car, title: 'Galeri', text: '3. gün dayın galeriyi sana devreder; ilk hafta içerideki sedanı satıp senetleri çevirirsin. 8. gün oto pazarı açılır: ucuza al, gerekirse sanayide tamir ettir, değerinin biraz üstünde ilana koy. Alıcılar 11, 14 ve 17\'de uğrar; pazarlığa oturursun. Ekspertizsiz alınan araçta gizli kusur çıkabilir.' },
  { icon: HandCoins, title: 'Pazarlık', text: 'Sert teklif karşı tarafın keyfini kaçırır, sabrı biterse kalkar gider. "Son oluru ne?" diye bir kez sorabilirsin. Peşin, senet, takas ya da kapora ile anlaşabilirsin.' },
  { icon: Warehouse, title: 'Tesisler', text: 'Sahanın altındaki Tesisler simgesinden çit, duş, kamera gibi ek tesisler kurarsın. Kimi gelir getirir (havlu, park, video, bilet), kimi dert kartlarını keser. Her tesisin kartında günde yaklaşık ne kazandıracağı yazar. Bakımsız tesis yarım çalışır.' },
  { icon: Trophy, title: 'Turnuva ve okul', text: 'Tribün ve 2. seviye ışık varsa cuma sabahı hafta sonu turnuvası teklifi gelir: katılım ücreti ve kantin cirosu getirir. Futbol okulu hafta içi 16:00\'da çocuk antrenmanı yapar, aidat yazar.' },
  { icon: Building2, title: 'Kompleks ve şubeler', text: 'Sahanın altındaki Kompleks simgesinden ana tesise ikinci saha ve kapalı saha kurarsın (Usta rütbesinde ya da 12. günden sonra güven 50 olunca): akşam ana sahaya sığmayan takımlar orada oynar, gece kasana yazılır. Peşin paran yoksa Müteahhit Kadir\'le senetle kurarsın: %30 peşinat, kalanı vade farkıyla üç senet. Kapalı saha yağmur ve kıştan etkilenmez. Ayrıca başka semtlerde şube açabilirsin. Şube kendi kendine çalışır, müdürü sen seçersin: akraba ucuz ama gevşek, profesyonel pahalı ama kârlı. Şube kantinini ve zeminini yükseltebilir, kampanya yapabilirsin.' },
  { icon: CalendarClock, title: 'Ajanda', text: 'Sahada üstteki şerit yaklaşan özel günleri gösterir: derbi akşamı (saha boşalır, kahvehane maç yayınındaysa dolar), yağmur (iptal artar), maaş günü (saha ve galeri hareketli), bayram arifesi (araba satılır) ve mahalle konseri (kantin dolar). Bir gün önceden duyurulur; hazırlığı sen yaparsın.' },
  { icon: Store, title: 'Sipariş panosu', text: 'Firmalar ara sıra kurumsal teklif bırakır (İşler sekmesi). Akşam saati kontratında bir firma 4 hafta aynı akşamı sabit kiralar ve iptal etmez; bozarsan iki maç parası ceza öder, güven kaybedersin. Filo siparişinde istenen segmentte aracı son güne kadar teslim edersin; firma kendi ekspertiziyle gerçek değerin %5 üstünü öder, hepsini verince prim gelir.' },
  { icon: Building2, title: 'Şube sözleşmesi', text: 'Her şubeyi maaşlı müdürle, yüzdelik müdürle (maaş yok, cironun %18\'i onun, daha çok doldurur) ya da kiraya vererek (her gün sabit kira, risk kiracıda ama saha hızlı yıpranır) işletebilirsin. Sözleşme haftada bir değişir.' },
  { icon: Warehouse, title: 'Saha arsası', text: 'Hesap sekmesinden arsanın yarısını, sonra tamamını alabilirsin. Yarı hisse kirayı yarıya, tam hisse sıfıra indirir. Arsa değeri dalgalanır ama zamanla artar ve net durumuna eklenir; istersen hisseni satarsın.' },
  { icon: Car, title: 'Koleksiyon albümü', text: 'Oto pazarına ara sıra nadir nostaljik modeller düşer. Galerine giren her yeni model albüme yazılır: 3 modelde alıcılar artar, 6\'da güven, 8\'de reklam geliri gelir.' },
  { icon: Lightbulb, title: 'Gün sonu raporu', text: 'Net durumun düştüğü gecelerde raporda "Neden düştü?" kutusu çıkar ve en önemli iki nedeni söyler. Akşam saatleri dolu diye geri dönen takımları da yazar: çoksa zam ya da ikinci saha zamanı gelmiştir. Fiyat ayarında da o fiyatla akşamın ne kadar dolacağını görürsün.' },
  { icon: Shield, title: 'Kulüp', text: 'Kendi amatör takımını kurarsın. Kadroyu ve transferleri yönetir, çarşamba ve pazar 15:00\'te lig maçlarına çıkarsın; sezon çift devre, 14 hafta. İlk 11\'i otomatik bırak ya da elle kur, gençleri antrenmanla yetiştir, haftada bir hazırlık maçı oyna. Maçta 2-3 kritik anda şut, pas, çalım ya da müdahaleyi sen seçersin; devre arasında konuşmayı ve planı belirlersin, üç değişiklik hakkın var. Kırmızı kart ve 4 sarı ceza getirir. Lige ek olarak cumartesi 15:00\'te 8 takımlı hafta sonu kupası oynanır: tek maç, berabere biterse seri penaltı. İlk iki takım bir üst lige çıkar; üst ligde sponsor ve bilet geliri büyür.' },
  { icon: BookMarked, title: 'Usta defteri', text: 'Her oyun bittiğinde, kaybetsen bile deftere puan yazılır. Ana menüdeki Usta defterinden bu puanla kalıcı avantajlar alırsın; sonraki bütün oyunlarda geçerlidir.' },
  { icon: Store, title: 'Dükkânlar ve ekip', text: 'Para biriktikçe kahvehane, oto yıkama ve lastikçi açılır. Her biri gün boyu para getirir ve diğer işlerini destekler; bakımını çırak gece kendisi yapar. Sıkışırsan Dayının kasasından borç alabilir, boştaki parayı dayına emanet edebilirsin. Sahacı ve usta işe alırsan işler hızlanır ama maaş gece kasadan çıkar.' },
];

const TERMS: [string, string][] = [
  ['Senet', 'Belli bir günde ödeyeceğine dair imzalı borç kâğıdı. Vadesi gelince gece kasadan otomatik çekilir.'],
  ['Protesto', 'Senet ödenmezse noterden çekilen ihtar. Esnaf güvenin düşer. İkinci protestoda icra gelir, oyun biter.'],
  ['Erteleme', 'Senedi ödeyemediğinde alacaklıdan birkaç gün süre istemek. Her erteleme pahalanır ve güveni yer.'],
  ['Kapora', 'Alıcının aracı ayırtmak için verdiği ön ödeme. Kalanı ertesi gün getirir; vazgeçerse kapora sende kalır.'],
  ['Ekspertiz', 'Aracın gizli kusurlarını (boya, değişen, motor) ortaya çıkaran muayene. Para ve zaman ister ama sürprizi önler.'],
  ['Takas', 'Alıcının kendi aracını verip üstüne fark ödemesi. Gelen aracın kusurlarını bilmiyorsan risklidir.'],
  ['Emanet (konsinye)', 'Başkasının aracını senin galerinde satman. Satarsan aradaki fark senin; süre dolarsa sahibi geri alır.'],
  ['Toptancıya basmak', 'Aracı galericiye piyasanın altında, anında nakde çevirmek. Zor günde can simidi.'],
  ['Tefeci', 'Bankadan hızlı ama çok yüksek faizle borç veren. Senedi kurtarır ama sonra daha büyük senet getirir.'],
  ['Esnaf güveni', 'Çevrenin sana itibarı. Yüksekse ertelemeler kolaylaşır, iyi teklifler gelir, yeni dükkânlar açılır.'],
  ['Memnuniyet', 'Halı saha müşterilerinin keyfi. Düşerse takımlar başka sahaya kayar.'],
  ['Net durum', 'Her şeyini satıp bütün borçlarını ödesen elinde kalacak para. Kazanma şartı buna bakar.'],
];

const TIPS = [
  'İlk günlerde nakit tut: ilk senet 4. günün gecesi ödenir.',
  'Sabah oto pazarına bak, akşamı sahaya bırak.',
  'Kasadaki para gelecek senedi karşılamıyorsa elindeki aracı toptancıya basmayı düşün.',
  'Pasif bir butona dokunursan neden basamadığını söyler.',
];

export function HelpSheet({ onClose, start = 'nasil' }: { onClose: () => void; start?: 'nasil' | 'sozluk' }) {
  const [tab, setTab] = useState<'nasil' | 'sozluk'>(start);
  return (
    <div className="overlay top" onClick={onClose}>
      <div className="sheet help" onClick={(e) => e.stopPropagation()}>
        <div className="sheet-h">
          <h2><Ico icon={BookOpen} size={20} /> {tab === 'nasil' ? 'Nasıl oynanır' : 'Esnaf sözlüğü'}</h2>
          <button className="icon-btn" onClick={onClose} aria-label="Kapat"><Ico icon={X} /></button>
        </div>
        <div className="seg top">
          <button className={tab === 'nasil' ? 'on' : ''} onClick={() => setTab('nasil')}>Nasıl oynanır</button>
          <button className={tab === 'sozluk' ? 'on' : ''} onClick={() => setTab('sozluk')}>Sözlük</button>
        </div>
        {tab === 'nasil' ? (
          <>
            {HOWTO.map((h) => (
              <div key={h.title} className="help-row">
                <span className="ico-tile"><Ico icon={h.icon} /></span>
                <div>
                  <b>{h.title}</b>
                  <p>{h.text}</p>
                </div>
              </div>
            ))}
            <div className="help-tips">
              <b><Ico icon={Lightbulb} size={16} /> Dayının tüyoları</b>
              <ul>{TIPS.map((t) => <li key={t}>{t}</li>)}</ul>
            </div>
          </>
        ) : (
          <dl className="terms">
            {TERMS.map(([k, v]) => (
              <div key={k}>
                <dt>{k}</dt>
                <dd>{v}</dd>
              </div>
            ))}
          </dl>
        )}
      </div>
    </div>
  );
}
