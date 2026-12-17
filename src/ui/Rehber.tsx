import { useEffect, useLayoutEffect, useState, type CSSProperties } from 'react';
import { ChevronRight } from 'lucide-react';
import { finance, gallery, type GameState } from '../engine';
import { Ico } from './icons';
import { useGame, useS } from './store';

/** Dayı: kasketli, bıyıklı esnaf yüzü */
export function DayiFace({ size = 46 }: { size?: number }) {
  return (
    <svg className="dayi-face" viewBox="0 0 48 48" width={size} height={size} aria-hidden>
      <circle cx="24" cy="24" r="23" fill="#2a3a2e" />
      <ellipse cx="24" cy="27" rx="13" ry="14" fill="#e0b48a" />
      <path d="M9 20 Q24 4 39 20 L41 23 Q24 17 7 23 Z" fill="#4a3b2c" />
      <path d="M8 22 Q24 18 40 22 L43 24 Q24 21 5 24 Z" fill="#3a2e22" />
      <circle cx="19" cy="26" r="1.7" fill="#2a1f16" />
      <circle cx="29" cy="26" r="1.7" fill="#2a1f16" />
      <path d="M16 22.5 L21.5 23" stroke="#cfcfcf" strokeWidth="1.4" strokeLinecap="round" />
      <path d="M26.5 23 L32 22.5" stroke="#cfcfcf" strokeWidth="1.4" strokeLinecap="round" />
      <path d="M15 33 Q19 29.5 24 31.5 Q29 29.5 33 33 Q29 33.5 24 32.6 Q19 33.5 15 33 Z" fill="#d9d9d9" />
      <path d="M20.5 36.5 Q24 38.5 27.5 36.5" stroke="#8a5a3c" strokeWidth="1.3" fill="none" strokeLinecap="round" />
    </svg>
  );
}

/** sel: aydınlatılan yer. tap: oyuncu oraya dokununca geçer (gerçek düğme çalışır). alt: dokunmadan geçme düğmesi */
interface Step { sel?: string; text: string; tap?: boolean; alt?: string }

/** İlk açılış: dayı ilk günü oyuncuya elleriyle yaptırır */
export const TOUR: Step[] = [
  { text: 'Hoş geldin yeğenim! Halı sahayı sana bıraktım, üç gün sonra galeriyi de. Borçlarım da seninle geldi. İlk hedefin: 30. günü artıda bitirmek. Gel, ilk günü birlikte yapalım; sen dokun, ben anlatayım.' },
  { sel: '.tb-stats .stat.cash', text: 'Bu kasan. Maç parası, kantin, araç satışı buraya girer; masraflar buradan çıkar.' },
  { sel: '.tb-stats .stat:nth-child(2)', text: 'Bu da sıradaki borç senedin: ne zaman, ne kadar. Günü gelince gece kasadan kendiliğinden düşer. Alttaki çubuk dolu ve yeşilse kasan yetiyor; kırmızıysa para bulman lazım. Ödeyemezsen protesto, ikincisinde icra.' },
  { sel: '.bottomnav button[data-tab="kasa"]', text: 'Bütün borçların, alacakların ve paranın nereye gittiği Hesap sekmesinde. Borç kutusuna dokunsan da oraya gidersin.' },
  { sel: '.card .strip', tap: true, text: 'Bu akşamın maç saatleri. Asıl para 19:00\'dan sonra. Bir saate dokun, bak kim gelecek.' },
  { sel: '.icon-btn[aria-label="Saha ayarları"]', tap: true, text: 'Kazancı en çok fiyat belirler. Şu çark simgesine dokun.' },
  { sel: '.overlay .stepper', tap: true, alt: 'Böyle kalsın', text: 'Saat ücretini −100 / +100 ile değiştir. Ucuz koyarsan çok arar ama az kazanırsın; pahalı koyarsan saatler boş kalır.' },
  { sel: '.overlay .price-est', text: 'Bu çubuk, bu fiyatla bu akşamın ne kadar dolacağını tahmin eder. Ayarı her zaman buradan değiştirebilirsin.' },
  { sel: '.overlay .sheet > .btn:last-child', tap: true, text: 'Tamam deyip kapat.' },
  { sel: '.places button[data-hub="isler"]', text: 'Günün üç işi burada. Üçünü de bitirirsen dayından harçlık. Yanındaki simgelerden tesislerine bakarsın; gün geçtikçe yenileri açılır.' },
  { sel: '.scene', text: 'Mahallen burası. Sahaya, kantine, soyunma odasına dokunursan bakım yaptırırsın; sokaktaki dükkânlara da dokunabilirsin. Ara ara sahnede küçük işler belirir: yetişip dokunursan bahşiş, güven, memnuniyet getirir.' },
  { sel: '.endday', text: 'Akşam işin bitince günü buradan akıtırsın. Ama hızlı geçerken kapıya gelen müşteriyi, telefonla arayan takımı kaçırırsın.' },
  { sel: '.tb-speed button:nth-child(2)', tap: true, text: 'Hazırsan zamanı başlat: oynat tuşuna bas. Karar kartı çıkınca saat kendiliğinden durur, acele etme. Ben arada uğrarım.' },
];

interface Box { x: number; y: number; w: number; h: number }

function rectOf(sel: string | undefined): Box | null {
  if (!sel) return null;
  const phone = document.querySelector('.phone');
  const el = document.querySelector(sel);
  if (!phone || !el) return null;
  const p = phone.getBoundingClientRect();
  const r = el.getBoundingClientRect();
  if (!r.width || !r.height) return null;
  return { x: r.left - p.left, y: r.top - p.top, w: r.width, h: r.height };
}

/** Turu çalıştıran katman: hedefi aydınlatır, altına ya da üstüne konuşma balonu koyar.
 *  Dokunma adımlarında yalnızca aydınlık yer tıklanır; gerisi kapalıdır. */
export function DayiTour() {
  const { rehber, rehberNext, rehberSkip, setTab } = useGame();
  const [box, setBox] = useState<Box | null>(null);
  const step = rehber !== null ? TOUR[rehber] : null;
  useLayoutEffect(() => {
    if (rehber !== null) setTab('saha');
  }, [rehber === null]); // eslint-disable-line react-hooks/exhaustive-deps
  useLayoutEffect(() => {
    if (!step) return;
    setBox(null);
    const el = step.sel ? document.querySelector(step.sel) : null;
    // üst bardaki ve alt menüdeki öğeler hariç: kısmen bile görünmüyorsa önce kaydır
    if (el && el.closest('.stack')) {
      const r = el.getBoundingClientRect();
      const top = document.querySelector('.topbar')?.getBoundingClientRect().bottom ?? 0;
      const bot = document.querySelector('.bottomnav')?.getBoundingClientRect().top ?? window.innerHeight;
      if (r.top < top + 8 || r.bottom > bot - 8) el.scrollIntoView({ block: 'center' });
    }
    const upd = () => setBox(rectOf(step.sel));
    upd();
    // açılan pencere kayarak geldiği için birkaç kez ölç
    const ts = [80, 250, 450, 800].map((ms) => setTimeout(upd, ms));
    window.addEventListener('resize', upd);
    document.addEventListener('scroll', upd, true);
    return () => {
      ts.forEach(clearTimeout);
      window.removeEventListener('resize', upd);
      document.removeEventListener('scroll', upd, true);
    };
  }, [step]);
  // dokunma adımı: oyuncu hedefe dokununca asıl düğme çalışır, sonra tur ilerler
  useEffect(() => {
    if (!step?.tap || !box) return;
    const el = document.querySelector(step.sel!);
    if (!el) return;
    // asıl düğmenin sonucu bir an görünsün
    // aynı adımda ikinci dokunuş ya da yeniden ölçüm turu iki kez ilerletmesin
    const at = rehber;
    const on = () => {
      el.removeEventListener('click', on);
      setTimeout(() => { if (useGame.getState().rehber === at) rehberNext(); }, 450);
    };
    el.addEventListener('click', on);
    return () => el.removeEventListener('click', on);
  }, [step, box, rehber, rehberNext]);
  if (rehber === null || !step) return null;
  const last = rehber === TOUR.length - 1;
  const pr = document.querySelector('.phone')?.getBoundingClientRect();
  const ph = pr?.height ?? 800;
  const pw = pr?.width ?? 400;
  const below = box ? box.y + box.h / 2 < ph * 0.5 : false;
  const pad = 6;
  // sahne gibi büyük hedefte balon dışarıya sığmaz: hedefin içine, alt kenara oturur
  const inside = !!box && box.h > ph * 0.4;
  // hedef bulunamazsa dokunma adımı da düz anlatıma döner
  const tapping = !!step.tap && !!box;
  const hole = box && { l: box.x - pad, t: box.y - pad, r: box.x + box.w + pad, b: box.y + box.h + pad };
  return (
    <div className={`dayi-tour ${tapping ? 'act' : ''}`} role="dialog" aria-label="Dayının turu">
      {box ? (
        <i className={`dayi-spot ${tapping ? 'tap' : ''}`} style={{ left: box.x - pad, top: box.y - pad, width: box.w + pad * 2, height: box.h + pad * 2 }} />
      ) : (
        <i className="dayi-dim" />
      )}
      {tapping && hole && (
        <>
          <i className="dayi-block" style={{ left: 0, top: 0, width: pw, height: Math.max(0, hole.t) }} />
          <i className="dayi-block" style={{ left: 0, top: hole.b, width: pw, height: Math.max(0, ph - hole.b) }} />
          <i className="dayi-block" style={{ left: 0, top: hole.t, width: Math.max(0, hole.l), height: hole.b - hole.t }} />
          <i className="dayi-block" style={{ left: hole.r, top: hole.t, width: Math.max(0, pw - hole.r), height: hole.b - hole.t }} />
          <i className="dayi-finger" style={{ left: box!.x + box!.w / 2, top: box!.y + box!.h / 2 }} />
        </>
      )}
      <div
        className={`dayi-bubble ${inside ? 'inside' : box ? (below ? 'below' : 'above') : 'center'}`}
        style={inside ? { bottom: ph - box!.y - box!.h + 14 } : box ? ({ ...(below ? { top: box.y + box.h + pad + 12 } : { bottom: ph - box.y + pad + 12 }), '--ax': `${Math.max(18, Math.min(pw - 50, box.x + box.w / 2 - 19))}px` } as unknown as CSSProperties) : undefined}
        key={rehber}
      >
        <DayiFace />
        <div className="dayi-say">
          <b>Dayın <small>{rehber + 1}/{TOUR.length}</small></b>
          <p>{step.text}</p>
          <div className="dayi-act">
            {!last && <button className="dayi-skip" onClick={rehberSkip}>Turu geç</button>}
            {tapping ? (
              step.alt ? <button className="dayi-next ghost" onClick={rehberNext}>{step.alt} <Ico icon={ChevronRight} size={15} /></button> : <span className="dayi-hint">Parlayan yere dokun</span>
            ) : (
              <button className="dayi-next" onClick={rehberNext}>
                {last ? 'Başlayalım' : rehber === 0 ? 'Hadi dayı' : 'Anladım'} <Ico icon={ChevronRight} size={15} />
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

/** İlk günlerde duruma göre dayının tek cümlelik lafları */
interface Tip { id: string; when: (s: GameState) => boolean; text: string }
export const TIPS: Tip[] = [
  {
    id: 'senet_yetmez',
    when: (s) => {
      const n = finance.openNotes(s, 'borc')[0];
      if (!n || n.dueDay - s.day > 1) return false;
      const amt = finance.openNotes(s, 'borc').filter((x) => x.dueDay === n.dueDay).reduce((a, x) => a + x.amount, 0);
      return s.cash < amt;
    },
    text: 'Yeğenim, senet kapıda ama kasa yetmiyor. Bir araç sat, ya da Hesap sekmesinden ertelemeye bak. Tefeci en son çare.',
  },
  {
    id: 'sedan_para',
    when: (s) => s.gallery.vehicles.some((v) => v.id === 'c1' && v.status === 'satildi') && finance.openNotes(s, 'borc').some((n) => n.counterparty === 'Oto pazarı Cevdet'),
    text: 'Sedan parası kasada ama hepsi senin değil yeğenim: Cevdet\'in senetleri bunun içinden ödenecek. Harcamadan önce Hesap sekmesindeki senetlere bak; kalanla sahayı büyüt.',
  },
  { id: 'galeri', when: (s) => gallery.galleryOpen(s), text: 'Galeri artık senin. Sedanı fiyatına göre koy: ucuz koyan hızlı satar, pahalı koyan bekler. Alıcılar öğleden sonra uğrar. Oto pazarına gelecek hafta ineriz.' },
  { id: 'sabah', when: (s) => s.day === 1 && s.minute >= 9 * 60, text: 'Sabahları saha boş olur, asıl kalabalık akşam. Boş vakitte sahaya bir bakım yaptır, Cemil\'le de bir tanış.' },
  { id: 'aksam', when: (s) => s.day === 1 && s.minute >= 19 * 60, text: 'İşte maç saati! Takımlar geldi, kantin de işler. Gözün sahada olsun; maç arası kavga da çıkar, bahşiş de.' },
  { id: 'gece', when: (s) => s.day === 1 && s.minute >= 22 * 60 + 30, text: 'Gün bitiyor. Gece senetler düşer, sonra rapor gelir: nereden kazandın, nereye gitti, hepsi orada.' },
  { id: 'hafta', when: (s) => s.day === 3 && !!s.weekly, text: 'Sahanın altındaki Görevler simgesinde bu haftanın üç hedefi var. Üçünü birden bitirirsen sandık açarsın; içinden forma, bayrak çıkar.' },
  // ilk on gün: dayı ileride açılacak işlerden birer cümleyle haber verir
  { id: 'ufuk_lig', when: (s) => s.day === 4 && s.minute >= 13 * 60, text: 'Takımların çoğalınca bir mahalle ligi kur yeğenim. Fikstürlü maç kantini doldurur, şampiyona da kupa töreni yaparsın. Lig simgesi sahanın altında.' },
  { id: 'ufuk_penalti', when: (s) => s.day === 5 && s.minute >= 13 * 60, text: 'Cuma akşamları gençler penaltı gecesi ister. Giriş parasını alırsın, açılış şutu senden; kaleci okur, hep aynı köşeye vurma.' },
  { id: 'ufuk_turnuva', when: (s) => s.day === 6 && s.minute >= 13 * 60, text: 'Tribünü kurup ışığı bir kademe yükseltirsen hafta sonu turnuvası düzenlersin. Gündüz boş duran saha o gün para basar.' },
  { id: 'ufuk_okul', when: (s) => s.day === 7 && s.minute >= 13 * 60, text: 'Hafta içi dörtle beş arası saha boş. Futbol okulu açarsan çocukların aidatı o saati doldurur; Tesisler\'de duruyor.' },
  { id: 'ufuk_kulup', when: (s) => s.day === 9 && s.minute >= 13 * 60, text: 'Bir gün kendi kulübünü kurarsın: forma senin, kadro senin, lig maçı senin sahanda. Kulüp simgesinde şartları yazıyor.' },
  { id: 'isler', when: (s) => s.day >= 2 && s.minute >= 12 * 60, text: 'İşler sekmesine bir bak: bölüm hedefin orada, Dayı\'nın kasası da. Dükkânlar birkaç gün sonra açılır; ama önce senetleri düşün, borçla büyüyen batar.' },
];

export function DayiTip() {
  const s = useS();
  const { rehber, tipsOff, tipsSeen, seeTip, tipsSkip, tip, setTip } = useGame();
  const busy = rehber !== null || tipsOff || s.day > 10 || s.phase !== 'playing' || !!s.activeEvent || !!s.negotiation;
  useEffect(() => {
    if (busy || tip) return;
    const t = TIPS.find((x) => !tipsSeen.includes(x.id) && x.when(s));
    if (t) setTip(t.id);
  }, [s, busy, tip, tipsSeen, setTip]);
  const t = TIPS.find((x) => x.id === tip);
  if (!t || busy) return null;
  return (
    <div className="dayi-tip" role="status" key={t.id}>
      <DayiFace size={38} />
      <div className="dayi-say">
        <p>{t.text}</p>
        <div className="dayi-act">
          <button className="dayi-skip" onClick={tipsSkip}>Geç</button>
          <button className="dayi-next" onClick={() => seeTip(t.id)}>Tamam dayı</button>
        </div>
      </div>
    </div>
  );
}
