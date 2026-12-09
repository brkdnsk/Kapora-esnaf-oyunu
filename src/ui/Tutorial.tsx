import { useGame, useS } from './store';
import { Circle, CircleCheck, Lightbulb, NotebookPen, X } from 'lucide-react';
import { Ico } from './icons';

/** Dayının defteri: ilk günlerde yol gösteren, kendiliğinden işaretlenen yapılacaklar listesi */
export const TUT_STEPS: { id: string; title: string; tip: string; tab?: string }[] = [
  { id: 'galeri', title: 'Galerideki sedana bak', tip: 'Fiyatın altında günlük alıcı ihtimali yazar. Ucuz koyan hızlı satar, pahalı koyan bekler. Alıcılar 11:00, 14:00, 17:00 civarı uğrar.', tab: 'galeri' },
  { id: 'pazar', title: 'Oto pazarındaki ilanları incele', tip: 'Acil satılık ve ucuz emektarlar kâr kapısı. Önce ekspertiz (kusur çıkarsa fiyat düşer), sonra pazarlık.', tab: 'galeri' },
  { id: 'kasa', title: 'Senet takvimine göz at', tip: 'Vadesi gelen senet gece 24:00\'te kasadan düşer. Para yetmezse kriz: erteleme, altın ya da tefeci. İki protesto = icra.', tab: 'kasa' },
  { id: 'ekip', title: 'Cemil\'le tanış', tip: 'Morali düşen personel işi aksatır, hatta bırakıp gider. Bahşiş ve zam morali toparlar.', tab: 'ekip' },
  { id: 'saha', title: 'Sahaya bir bakım yap ya da fiyatı ayarla', tip: 'Zemin kötüleşince sakatlık riski ve şikâyet artar. Ucuz fiyat çok arar ama az kazandırır.', tab: 'saha' },
  { id: 'gun', title: 'İlk günü kapat', tip: '"Günü bitir" zamanı hızlandırır; kararlarda yine durur. Gün sonu raporunda nereden kazandığını görürsün.' },
];

export function TutorialCard() {
  const s = useS();
  const { tut, tutHidden, hideTut, setTab } = useGame();
  if (tutHidden || s.day > 3) return null;
  const done = new Set(tut);
  if (s.day > 1) done.add('gun');
  const left = TUT_STEPS.filter((x) => !done.has(x.id));
  if (!left.length) return null;
  const cur = left[0];
  return (
    <section className="card tut">
      <div className="tut-h">
        <b><Ico icon={NotebookPen} size={17} /> Dayının defteri</b>
        <small>{TUT_STEPS.length - left.length}/{TUT_STEPS.length}</small>
        <button className="tut-x" onClick={hideTut} aria-label="Defteri kapat"><Ico icon={X} size={16} /></button>
      </div>
      <ul>
        {TUT_STEPS.map((x) => (
          <li key={x.id} className={done.has(x.id) ? 'done' : x.id === cur.id ? 'cur' : ''}>
            <span><Ico icon={done.has(x.id) ? CircleCheck : Circle} size={16} /></span>
            {x.tab && !done.has(x.id) ? <button onClick={() => setTab(x.tab as never)}>{x.title}</button> : <em>{x.title}</em>}
          </li>
        ))}
      </ul>
      <p className="tut-tip"><Ico icon={Lightbulb} size={15} /> <span>{cur.tip}</span></p>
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
