import { useGame, useS } from './store';
import { useState } from 'react';
import { Lightbulb, NotebookPen, X } from 'lucide-react';
import { Ico } from './icons';
import { career, gallery } from '../engine';

/** Dayının defteri: ilk günlerde yol gösteren, kendiliğinden işaretlenen yapılacaklar listesi */
export const TUT_STEPS: { id: string; title: string; tip: string; tab?: string }[] = [
  { id: 'saha', title: 'Sahaya bir bakım yap ya da fiyatı ayarla', tip: 'Zemin kötüleşince sakatlık riski ve şikâyet artar. Ucuz fiyat çok arar ama az kazandırır.', tab: 'saha' },
  { id: 'kasa', title: 'Senet takvimine göz at', tip: 'Vadesi gelen senet gece 24:00\'te kasadan düşer. Para yetmezse kriz: erteleme, dayın ya da tefeci. İki protesto = icra.', tab: 'kasa' },
  { id: 'ekip', title: 'Cemil\'le tanış', tip: 'Morali düşen personel işi aksatır, hatta bırakıp gider. Bahşiş ve zam morali toparlar.', tab: 'ekip' },
  { id: 'gun', title: 'İlk günü kapat', tip: '"Günü bitir" zamanı hızlandırır; kararlarda yine durur. Ama hızlı geçerken kapıya gelen müşteri, telefonla arayan takım ve maç sonu teklifleri kaçar. Gün sonu raporunda nereden kazandığını görürsün.' },
  { id: 'galeri', title: 'Galerideki sedana bak', tip: 'Fiyatın altında günlük alıcı ihtimali yazar. Ucuz koyan hızlı satar, pahalı koyan bekler. Alıcılar 11:00, 14:00, 17:00 civarı uğrar.', tab: 'galeri' },
  { id: 'pazar', title: 'Oto pazarındaki ilanları incele', tip: 'Acil satılık ve ucuz emektarlar kâr kapısı. Önce ekspertiz (kusur çıkarsa fiyat düşer), sonra pazarlık.', tab: 'galeri' },
];

export function TutorialCard({ compact }: { compact?: boolean }) {
  const s = useS();
  const { tut, tutHidden, hideTut, setTab } = useGame();
  const [open, setOpen] = useState(false);
  // ilk üç günün dersleri üst barda; aynı şeyi iki yerde söyleme
  if (tutHidden || career.isTutorialDay(s) || s.day > gallery.GALLERY_DAY + 1) return null;
  const done = new Set(tut);
  if (s.day > 1) done.add('gun');
  // galeri adımları dayın galeriyi devrettiği gün başlar
  const left = TUT_STEPS.filter((x) => !done.has(x.id) && (x.tab !== 'galeri' || gallery.galleryOpen(s)) && (x.id !== 'ekip' || s.day > 1) && (x.id !== 'pazar' || gallery.marketOpen(s)));
  if (!left.length) return null;
  const cur = left[0];
  // küçük hâlde ilk dokunuş açıklamayı açar, ikincisi ilgili ekrana götürür
  const tap = () => {
    const go = compact ? open && cur.tab !== 'saha' : !open;
    if (go && cur.tab) setTab(cur.tab as never);
    setOpen(!open);
  };
  // sayaç gizli galeri adımlarını yapılmış saymasın: yalnızca gerçekten biten adımlar
  const doneN = TUT_STEPS.filter((x) => done.has(x.id)).length;
  return (
    <section className={`tut-mini ${compact ? 'compact' : ''} ${open ? 'open' : ''}`}>
      <span className="tut-n">{doneN + 1}/{TUT_STEPS.length}</span>
      <button className="go" onClick={tap}>
        <Ico icon={NotebookPen} size={14} /> {compact && !open ? 'İlk adımlar' : cur.title}
        {open && <small>{cur.tip}</small>}
      </button>
      {(!compact || open) && <button className="tut-x" onClick={hideTut} aria-label="Defteri kapat"><Ico icon={X} size={16} /></button>}
    </section>
  );
}

/** Bir kavramla ilk karşılaşmada kartın altında çıkan kısa açıklama */
export const FIRST_HINTS: Record<string, string> = {
  senet_odenemedi: 'Senet ödenemezse protesto edilir; ikincisi icra demek. Erteleme güveni düşürür, tefeci pahalıdır ama günü kurtarır.',
  arac_alicisi: 'Pazarlıkta önce yüksek söyle; alıcının sabrı ve ruh hali azaldıkça son fiyatına yaklaşır. Kapora ve senetli satış da var.',
  son_dakika_iptal: 'Boş kalan saat elektrik yakmaz ama para da getirmez. Yerine takım bulmak 30 dakikanı alır.',
  emanet_teklifi: 'Emanet araç sermaye istemez: satınca sahibine sözleşilen parayı verirsin, üstü senin.',
  eksik_oyuncu: 'Sahacı sahaya girerse o saat başka işe yetişemez; moral de düşebilir.',
};

export function FirstHint({ defId }: { defId: string }) {
  const { seenHints } = useGame();
  const h = FIRST_HINTS[defId];
  if (!h || seenHints.includes(defId)) return null;
  return (
    <p className="first-hint">
      <Ico icon={Lightbulb} size={15} /> <span>{h}</span>
    </p>
  );
}
