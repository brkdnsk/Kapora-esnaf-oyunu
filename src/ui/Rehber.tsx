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

interface Step { sel?: string; text: string }

/** İlk açılış turu: dayı ekranın parçalarını tek tek gösterir */
export const TOUR: Step[] = [
  { text: 'Hoş geldin yeğenim! Ben artık emekliyim; halı sahayı sana bıraktım, üç gün sonra galeriyi de. Ama borçlarım da geldi seninle. Gel, sana dükkânı bir gezdireyim.' },
  { sel: '.tb-stats .stat.cash', text: 'Bu kasan. Maç parası, kantin, araç satışı buraya girer. Gece 24:00\'te senetler buradan düşer.' },
  { sel: '.tb-stats .stat:nth-child(2)', text: 'Şu da sıradaki senet. Vadesinde ödeyemezsen protesto olur; iki protesto icra demek, dükkânı kaparız.' },
  { sel: '.tb-stats > :nth-child(3)', text: 'Güven, çarşının sana bakışı. Sözünü tutarsan artar; sıfırlanırsa kimse seninle iş yapmaz.' },
  { sel: '.scene', text: 'Akşam maçları buradan. Asıl para 19:00\'dan sonra gelir; zemini bakımlı tutarsan takımlar geri gelir. Kantin ve tesisler de bu sahnede.' },
  { sel: '.rank-strip', text: 'Bu da hedefin. İlk iş 30. günü net artıda atlatmak. Sonrası büyümek: oyun sen batana kadar sürer, her bölümde daha büyüğünü isterim.' },
  { sel: '.tb-speed', text: 'Zamanı buradan akıtırsın. Bir karar çıkınca saat kendiliğinden durur, düşünüp seçersin.' },
  { sel: '.endday', text: 'Akşam işin bitince günü buradan hızlıca akıtırsın. Ama acele etme: hızlı geçerken kapıya gelen müşteri, telefonla arayan takım seni bulamaz. Dükkânın başında duran fırsatı görür.' },
  { text: 'Hadi bakalım, bismillah. İlk günlerde arada uğrayıp bir iki laf ederim. Sıkılırsan "Geç" de, karışmam.' },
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

/** Turu çalıştıran katman: hedefi aydınlatır, altına ya da üstüne konuşma balonu koyar */
export function DayiTour() {
  const { rehber, rehberNext, rehberSkip, setTab } = useGame();
  const [box, setBox] = useState<Box | null>(null);
  const step = rehber !== null ? TOUR[rehber] : null;
  useLayoutEffect(() => {
    if (rehber !== null) setTab('saha');
  }, [rehber === null]); // eslint-disable-line react-hooks/exhaustive-deps
  useLayoutEffect(() => {
    if (!step) return;
    const upd = () => setBox(rectOf(step.sel));
    upd();
    const t = setTimeout(upd, 120);
    window.addEventListener('resize', upd);
    return () => {
      clearTimeout(t);
      window.removeEventListener('resize', upd);
    };
  }, [step]);
  if (rehber === null || !step) return null;
  const last = rehber === TOUR.length - 1;
  const pr = document.querySelector('.phone')?.getBoundingClientRect();
  const ph = pr?.height ?? 800;
  const pw = pr?.width ?? 400;
  const below = box ? box.y + box.h / 2 < ph * 0.5 : false;
  const pad = 6;
  return (
    <div className="dayi-tour" role="dialog" aria-label="Dayının turu">
      {box ? (
        <i className="dayi-spot" style={{ left: box.x - pad, top: box.y - pad, width: box.w + pad * 2, height: box.h + pad * 2 }} />
      ) : (
        <i className="dayi-dim" />
      )}
      <div
        className={`dayi-bubble ${box ? (below ? 'below' : 'above') : 'center'}`}
        style={box ? ({ ...(below ? { top: box.y + box.h + pad + 12 } : { bottom: ph - box.y + pad + 12 }), '--ax': `${Math.max(18, Math.min(pw - 50, box.x + box.w / 2 - 19))}px` } as unknown as CSSProperties) : undefined}
        key={rehber}
      >
        <DayiFace />
        <div className="dayi-say">
          <b>Dayın <small>{rehber + 1}/{TOUR.length}</small></b>
          <p>{step.text}</p>
          <div className="dayi-act">
            {!last && <button className="dayi-skip" onClick={rehberSkip}>Geç</button>}
            <button className="dayi-next" onClick={rehberNext}>
              {last ? 'Başlayalım' : rehber === 0 ? 'Göster dayı' : 'Anladım'} <Ico icon={ChevronRight} size={15} />
            </button>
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
    text: 'Yeğenim, senet kapıda ama kasa yetmiyor. Bir araç sat, ya da Kasa sekmesinden ertelemeye bak. Tefeci en son çare.',
  },
  { id: 'galeri', when: (s) => gallery.galleryOpen(s), text: 'Galeri artık senin. Sedanı fiyatına göre koy: ucuz koyan hızlı satar, pahalı koyan bekler. Alıcılar öğleden sonra uğrar.' },
  { id: 'sabah', when: (s) => s.day === 1 && s.minute >= 9 * 60, text: 'Sabahları saha boş olur, asıl kalabalık akşam. Boş vakitte sahaya bir bakım yaptır, Cemil\'le de bir tanış.' },
  { id: 'aksam', when: (s) => s.day === 1 && s.minute >= 19 * 60, text: 'İşte maç saati! Takımlar geldi, kantin de işler. Gözün sahada olsun; maç arası kavga da çıkar, bahşiş de.' },
  { id: 'gece', when: (s) => s.day === 1 && s.minute >= 22 * 60 + 30, text: 'Gün bitiyor. Gece senetler düşer, sonra rapor gelir: nereden kazandın, nereye gitti, hepsi orada.' },
  { id: 'hafta', when: (s) => s.day === 3 && !!s.weekly, text: 'Saha sekmesinin üstünde bu haftanın üç hedefi var. Üçünü birden bitirirsen sandık açarsın; içinden forma, bayrak çıkar.' },
  { id: 'isler', when: (s) => s.day >= 2 && s.minute >= 12 * 60, text: 'İşler sekmesine bir bak: bölüm hedefin orada, Dayı\'nın kasası da. Dükkânlar birkaç gün sonra açılır; ama önce senetleri düşün, borçla büyüyen batar.' },
];

export function DayiTip() {
  const s = useS();
  const { rehber, tipsOff, tipsSeen, seeTip, tipsSkip, tip, setTip } = useGame();
  const busy = rehber !== null || tipsOff || s.day > 3 || s.phase !== 'playing' || !!s.activeEvent || !!s.negotiation;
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
