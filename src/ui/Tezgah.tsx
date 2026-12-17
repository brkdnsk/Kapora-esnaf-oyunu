import { useEffect, useRef, useState } from 'react';
import type { LucideIcon } from 'lucide-react';
import { BriefcaseBusiness, Coffee, CupSoda, GlassWater, Megaphone, Recycle, Sandwich, Store, Timer, Truck, Zap } from 'lucide-react';
import { kontrat, mini, money, rhythm } from '../engine';
import { Ico } from './icons';
import { MINI_ICON } from './MiniGames';
import { buzz, sfx } from './sfx';
import { useGame, useS } from './store';

type Item = 'cay' | 'tost' | 'su' | 'gazoz';
const ITEMS: { id: Item; label: string; icon: LucideIcon }[] = [
  { id: 'cay', label: 'Çay', icon: Coffee },
  { id: 'tost', label: 'Tost', icon: Sandwich },
  { id: 'su', label: 'Su', icon: GlassWater },
  { id: 'gazoz', label: 'Gazoz', icon: CupSoda },
];
const NAMES = ['Kaleci Ali', 'Uzun Murat', 'Kaptan', 'Sağ bek', 'Yedek Emre', 'Hakem', 'Seyirci', 'Forvet Can', 'Libero', 'Kemal Abi'];
interface Order { id: number; item: Item; who: string; born: number; life: number }

/** Maç sırasında kantin: siparişe uyan ürüne dokun, süre dolmadan yetiştir */
export function TezgahGame() {
  const s = useS();
  const { dispatch, setTezgah } = useGame();
  const unit = rhythm.tezgahRushUnit(s);
  const [phase, setPhase] = useState<'ready' | 'play' | 'done'>('ready');
  const [orders, setOrders] = useState<Order[]>([]);
  const [served, setServed] = useState(0);
  const [combo, setCombo] = useState(0);
  const [best, setBest] = useState(0);
  const [left, setLeft] = useState(rhythm.TEZGAH_SECONDS);
  const [flash, setFlash] = useState<'ok' | 'bad' | null>(null);
  const [now, setNow] = useState(0);
  const seq = useRef(0);
  const t0 = useRef(0);

  const live = useRef<Order[]>([]);
  const comboRef = useRef(0);

  useEffect(() => {
    if (phase !== 'play') return;
    t0.current = performance.now();
    live.current = [];
    let lastSpawn = -1;
    const id = setInterval(() => {
      const t = (performance.now() - t0.current) / 1000;
      setNow(t);
      setLeft(Math.max(0, rhythm.TEZGAH_SECONDS - t));
      if (t >= rhythm.TEZGAH_SECONDS) {
        setPhase('done');
        return;
      }
      // süresi dolan sipariş: seri bozulur
      const alive = live.current.filter((o) => t - o.born < o.life);
      if (alive.length < live.current.length) {
        comboRef.current = 0;
        setCombo(0);
        buzz(40);
      }
      const gap = Math.max(0.55, 1.25 - t * 0.03);
      if (alive.length < 3 && t - lastSpawn > gap) {
        lastSpawn = t;
        const it = ITEMS[Math.floor(Math.random() * ITEMS.length)].id;
        alive.push({ id: ++seq.current, item: it, who: NAMES[Math.floor(Math.random() * NAMES.length)], born: t, life: Math.max(2.4, 4.2 - t * 0.07) });
      }
      live.current = alive;
      setOrders(alive);
    }, 100);
    return () => clearInterval(id);
  }, [phase]);

  const tap = (it: Item) => {
    if (phase !== 'play') return;
    const target = live.current.find((o) => o.item === it);
    if (!target) {
      comboRef.current = 0;
      setCombo(0);
      setFlash('bad');
      sfx.tap();
      buzz(30);
    } else {
      live.current = live.current.filter((o) => o.id !== target.id);
      setOrders(live.current);
      setServed((x) => x + 1);
      comboRef.current += 1;
      setCombo(comboRef.current);
      setBest((b) => Math.max(b, comboRef.current));
      setFlash('ok');
      sfx.coin();
    }
    setTimeout(() => setFlash(null), 160);
  };

  const finish = () => {
    dispatch({ type: 'TEZGAH', served, best });
    setTezgah(false);
  };
  const est = Math.round(served * unit * (1 + Math.min(best, 10) * 0.05));

  return (
    <div className="overlay top">
      <div className={`sheet tezgah ${flash ?? ''}`}>
        <div className="tz-head">
          <h2><Ico icon={Store} size={20} /> Tezgâh</h2>
          {phase === 'play' && <span className="tz-time"><Ico icon={Timer} size={15} /> {Math.ceil(left)} sn</span>}
        </div>

        {phase === 'ready' && (
          <>
            <p className="ask-text">Akşamın en kalabalık maçı, kantin doldu. Siparişlere uyan ürüne dokun; süresi dolmadan yetiştir. Arka arkaya yetiştirdikçe bahşiş artar.</p>
            <p className="note">Yoğun saat: sipariş başı ~{money(unit)} · {rhythm.TEZGAH_SECONDS} saniye · saat durur · bu akşam {rhythm.tezgahTaken(s) + 1}/{rhythm.TEZGAH_PER_NIGHT}</p>
            <button className="btn primary big" onClick={() => setPhase('play')}>Başla</button>
            <button className="btn ghost" onClick={() => setTezgah(false)}>Sonra</button>
          </>
        )}

        {phase === 'play' && (
          <>
            <div className="tz-stats">
              <span>Servis <b>{served}</b></span>
              <span className={combo >= 3 ? 'hot' : ''}><Ico icon={Zap} size={14} /> Seri <b>{combo}</b></span>
              <span>Kazanç <b>{money(est)}</b></span>
            </div>
            <div className="tz-orders">
              {[0, 1, 2].map((i) => {
                const o = orders[i];
                if (!o) return <div key={`e${i}`} className="tz-order empty" />;
                const it = ITEMS.find((x) => x.id === o.item)!;
                const pct = Math.max(0, 1 - (now - o.born) / o.life);
                return (
                  <div key={o.id} className={`tz-order ${pct < 0.3 ? 'late' : ''}`}>
                    <small>{o.who}</small>
                    <Ico icon={it.icon} size={30} />
                    <b>{it.label}</b>
                    <i><span style={{ width: `${pct * 100}%` }} /></i>
                  </div>
                );
              })}
            </div>
            <div className="tz-pad">
              {ITEMS.map((it) => (
                <button key={it.id} onClick={() => tap(it.id)}>
                  <Ico icon={it.icon} size={28} />
                  <span>{it.label}</span>
                </button>
              ))}
            </div>
          </>
        )}

        {phase === 'done' && (
          <>
            <div className="tz-result">
              <small>{served} sipariş · en uzun seri {best}</small>
              <b className={est > 0 ? 'good' : 'muted'}>+{money(est)}</b>
            </div>
            <button className="btn primary big" onClick={finish}>Kasaya koy</button>
          </>
        )}
      </div>
    </div>
  );
}

const OPP_ICON: Record<string, LucideIcon> = { acil_satici: Truck, kola: CupSoda, hurda: Recycle, sosyal: Megaphone, cay: Coffee };

/** Alt menünün üstünde: fırsat balonları ve tezgâh düğmesi (her sekmede) */
export function ActionDock() {
  const s = useS();
  const { dispatch, confirm, setTab, setTezgah, setMini } = useGame();
  const opps = rhythm.liveOpps(s);
  const tz = !rhythm.canTezgah(s);
  const minis = (Object.keys(mini.MINI) as (keyof typeof mini.MINI)[]).filter((id) => !mini.canMini(s, id));
  const kt = kontrat.offers(s).length;
  if (!opps.length && !tz && !minis.length && !kt) return null;
  return (
    <div className="dock">
      {kt > 0 && (
        <button className="dock-chip tz kt" onClick={() => setTab('yatirim')}>
          <Ico icon={BriefcaseBusiness} size={16} /> Kurumsal teklif
        </button>
      )}
      {minis.map((id) => (
        <button key={id} className="dock-chip tz mini" onClick={() => setMini(id)}>
          <Ico icon={MINI_ICON[id]} size={16} /> {mini.MINI[id].title}
        </button>
      ))}
      {tz && (
        <button className="dock-chip tz" onClick={() => setTezgah(true)}>
          <Ico icon={Store} size={16} /> Tezgâha geç
        </button>
      )}
      {opps.map((o) => {
        const info = rhythm.OPP_INFO[o.kind];
        const mins = Math.max(0, o.until - s.minute);
        return (
          <button
            key={o.id}
            className="dock-chip"
            onClick={() =>
              // seçimli balonlar doğrudan karar kartı açar
              o.kind === 'kola' || o.kind === 'hurda' || o.kind === 'cay' ? dispatch({ type: 'OPP_TAKE', id: o.id }) : confirm({
                title: info.title,
                text: info.text(o),
                ok: o.cost ? `Al · ${money(o.cost)}` : o.gain ? `Sat · +${money(o.gain)}` : o.kind === 'acil_satici' ? 'Pazara bak' : 'Otur',
                onOk: () => {
                  dispatch({ type: 'OPP_TAKE', id: o.id });
                  if (o.kind === 'acil_satici') setTab('galeri');
                },
              })
            }
          >
            <Ico icon={OPP_ICON[o.kind]} size={16} /> {info.title}
            <small className={mins <= 30 ? 'late' : ''}>{mins >= 60 ? `${Math.floor(mins / 60)} sa` : `${mins} dk`}</small>
          </button>
        );
      })}
    </div>
  );
}
