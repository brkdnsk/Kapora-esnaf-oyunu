import { useEffect, useRef, useState } from 'react';
import { CircleDot, Coffee, Gem, Hand, HandCoins, ShoppingBasket, type LucideIcon } from 'lucide-react';
import { anlik } from '../engine';
import type { AnlikId } from '../engine/systems/anlik';
import { Ico } from './icons';
import { buzz, sfx } from './sfx';
import { useGame } from './store';

const ICON: Record<AnlikId, LucideIcon> = { kantin: ShoppingBasket, top: CircleDot, selam: Hand, bahsis: HandCoins, cay: Coffee, tas: Gem };
/** Sahnedeki yeri (yüzde) */
const POS: Record<AnlikId, [number, number]> = { kantin: [74, 58], top: [22, 26], selam: [10, 66], bahsis: [48, 36], cay: [66, 20], tas: [40, 56] };
const LIFE = 7000;
/** Saniyede çıkma ihtimali: ortalama ~16 sn'de bir */
const RATE = 1 / 16;

/** Sahnede kısa süre beliren, dokununca küçük ödül veren anlık işler */
export function AnlikLayer() {
  const [cur, setCur] = useState<{ id: AnlikId; n: number } | null>(null);
  const [done, setDone] = useState<{ text: string; n: number } | null>(null);
  const seq = useRef(0);
  useEffect(() => {
    const t = setInterval(() => {
      const g = useGame.getState();
      const s = g.state;
      const busy = g.menu || g.welcome || !!g.ask || g.careerOpen || g.lifeOpen || g.tezgahOpen || !!g.miniOpen || g.rankUp !== null || g.rehber !== null || g.tip !== null;
      if (!s || busy || g.ff || g.speed === 0 || g.tab !== 'saha' || document.hidden || s.activeEvent || s.negotiation) return;
      setCur((c) => {
        if (c) return c;
        if (Math.random() > RATE) return null;
        const pool = anlik.pool(s);
        if (!pool.length) return null;
        const id = pool[Math.floor(Math.random() * pool.length)];
        sfx.tap();
        return { id, n: ++seq.current };
      });
    }, 1000);
    return () => clearInterval(t);
  }, []);
  useEffect(() => {
    if (!cur) return;
    const t = setTimeout(() => setCur((c) => (c?.n === cur.n ? null : c)), LIFE);
    return () => clearTimeout(t);
  }, [cur]);
  useEffect(() => {
    if (!done) return;
    const t = setTimeout(() => setDone(null), 1600);
    return () => clearTimeout(t);
  }, [done]);
  const take = () => {
    if (!cur) return;
    useGame.getState().dispatch({ type: 'ANLIK', id: cur.id });
    sfx.coin();
    buzz(20);
    setDone({ text: anlik.ANLIK[cur.id].done.split(': ')[1] ?? 'Tamam', n: cur.n });
    setCur(null);
  };
  const [x, y] = cur ? POS[cur.id] : [0, 0];
  const [dx, dy] = done ? [50, 40] : [0, 0];
  return (
    <>
      {cur && (
        <button key={cur.n} className={`anlik ${x > 55 ? 'r' : ''}`} style={{ left: `${x}%`, top: `${y}%` }} onClick={take}>
          <span className="anlik-ico"><Ico icon={ICON[cur.id]} size={16} /></span>
          <small>{anlik.ANLIK[cur.id].text}</small>
          <i className="anlik-timer" style={{ animationDuration: `${LIFE}ms` }} />
        </button>
      )}
      {done && <b key={done.n} className="anlik-done" style={{ left: `${dx}%`, top: `${dy}%` }}>{done.text}</b>}
    </>
  );
}
