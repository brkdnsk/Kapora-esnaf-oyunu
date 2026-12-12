import { clock, gunduz, hourLabel, money, pitch, tesis, weekday } from '../../engine';
import { useEffect, useState } from 'react';
import { Settings2, X } from 'lucide-react';
import { PitchScene } from '../Scene';
import { isTesis, TesisGrid, TesisSheet } from '../Tesis';
import { BranchesCard } from '../Sube';
import { clean, Ico } from '../icons';
import { Btn, Card, LogFeed } from '../common';
import { useGame, useS } from '../store';
import { TutorialCard } from '../Tutorial';
import { JobsCard } from '../Career';


function Ticker() {
  const s = useS();
  const [i, setI] = useState(0);
  const [all, setAll] = useState(false);
  const recent = s.log.slice(-4).reverse();
  useEffect(() => { setI(0); }, [s.log.length]);
  useEffect(() => {
    if (recent.length < 2) return;
    const t = setInterval(() => setI((x) => (x + 1) % recent.length), 4200);
    return () => clearInterval(t);
  }, [recent.length]);
  const l = recent[i];
  if (!l) return null;
  if (all) return (
    <Card title="Son olaylar" right={<button className="icon-btn" onClick={() => setAll(false)} aria-label="Kapat"><Ico icon={X} size={16} /></button>}>
      <LogFeed entries={s.log} limit={8} />
    </Card>
  );
  return (
    <div className={`ticker ${l.tone}`} onClick={() => setAll(true)}>
      <time>{clock(l.minute)}</time>
      <span key={`${l.day}-${l.minute}-${i}`}>{clean(l.text)}</span>
      <button aria-label="Tüm olaylar">Tümü</button>
    </div>
  );
}

function Daytime() {
  const s = useS();
  const d = s.pitch.daytime;
  const items: { k: string; t: string; tone?: string }[] = [];
  if (tesis.lv(s, 'okul') > 0) items.push({ k: 'okul', t: d?.okulDay === s.day ? `Okul: ${d.okulKids} öğrenci` : weekday(s.day) <= 4 ? 'Okul 16:00' : 'Okul tatil' });
  const t = d?.tournament;
  if (t && !t.done && t.day >= s.day) items.push({ k: 'cup', t: t.day === s.day ? `Turnuva bugün · ${t.teams} takım` : `Turnuva yarın · ${t.teams} takım`, tone: 'gold' });
  else if (gunduz.canHostTournament(s)) items.push({ k: 'cup', t: 'Turnuva: cuma teklif gelir' });
  if (d?.corpDay === s.day) items.push({ k: 'corp', t: 'Şirket maçı bugün' });
  if (!items.length) return null;
  return <div className="daytime">{items.map((x) => <span key={x.k} className={`chip ${x.tone ?? ''}`}>{x.t}</span>)}</div>;
}

function Slots() {
  const s = useS();
  const [sel, setSel] = useState<number | null>(null);
  const [settings, setSettings] = useState(false);
  const filled = s.pitch.slots.filter((x) => x.status !== 'bos' && x.status !== 'iptal').length;
  const cur = s.pitch.slots.find((x) => x.hour === sel);
  return (
    <Card title="Bu akşam" right={<><span className="chip">{filled}/5 dolu</span><button className="icon-btn" onClick={() => setSettings(true)} aria-label="Saha ayarları"><Ico icon={Settings2} size={16} /></button></>}>
      <div className="strip">
        {s.pitch.slots.map((sl) => (
          <button key={sl.hour} className={sl.status} onClick={() => setSel(sel === sl.hour ? null : sl.hour)}>
            <time>{hourLabel(sl.hour).slice(0, 2)}</time>
            <small>{sl.status === 'bos' ? (sl.callPending ? 'Telefon' : 'Boş') : sl.status === 'oynaniyor' ? 'Sahada' : sl.status === 'oynandi' ? '✓ ' + money(sl.price).replace(' ₺', '') : sl.status === 'iptal' ? 'İptal' : sl.status === 'gelmedi' ? 'Gelmedi' : sl.teamName.split(' ')[0]}</small>
          </button>
        ))}
      </div>
      <Daytime />
      {cur && (
        <div className="strip-detail">
          <b>{hourLabel(cur.hour)} · {cur.teamName || 'Boş saat'}</b>
          <span>{cur.status === 'bos' ? `Talep ${pitch.demand(s, cur.hour) > 1.1 ? 'yüksek' : pitch.demand(s, cur.hour) > 0.7 ? 'orta' : 'düşük'}, fiyat ${money(s.pitch.basePrice)}` : `${money(cur.price)}${cur.regular ? ', sabit takım' : ''}${cur.deposit > 0 ? ', kaporalı' : ''}${cur.captain ? `, kaptan ${cur.captain}` : ''}`}</span>
        </div>
      )}
      {settings && (
        <div className="overlay" onClick={() => setSettings(false)}>
          <div className="sheet" onClick={(e) => e.stopPropagation()}>
            <PriceControl />
            <Btn kind="ghost" onClick={() => setSettings(false)}>Tamam</Btn>
          </div>
        </div>
      )}
    </Card>
  );
}

function PriceControl() {
  const s = useS();
  const dispatch = useGame((x) => x.dispatch);
  const p = s.pitch.basePrice;
  const set = (v: number) => dispatch({ type: 'SET_PRICE', price: v });
  return (
    <Card title="Saatlik ücret" right={<small className="muted">Yeni rezervasyonlara uygulanır</small>}>
      <div className="stepper">
        <Btn onClick={() => set(p - 100)} disabled={p <= pitch.PRICE_MIN}>−100</Btn>
        <div className="stepper-v">
          <b>{money(p)}</b>
          <small>{p < 2300 ? 'Ucuz, çok arar' : p > 3000 ? 'Pahalı, az arar' : 'Piyasa fiyatı'}</small>
        </div>
        <Btn onClick={() => set(p + 100)} disabled={p >= pitch.PRICE_MAX}>+100</Btn>
      </div>
      <h4 className="mini-h">Telefonla gelen rezervasyonlar</h4>
      <div className="seg">
        {(
          [
            ['yaz', 'Hepsini yaz'],
            ['kapora', 'Kapora iste'],
            ['sor', 'Bana sor'],
          ] as const
        ).map(([k, l]) => (
          <button key={k} className={(s.pitch.bookingPolicy ?? 'yaz') === k ? 'on' : ''} onClick={() => dispatch({ type: 'SET_BOOKING_POLICY', policy: k })}>
            {l}
          </button>
        ))}
      </div>
      <p className="note">
        {(s.pitch.bookingPolicy ?? 'yaz') === 'yaz'
          ? 'Arayan herkes yazılır, oyun durmaz.'
          : (s.pitch.bookingPolicy ?? 'yaz') === 'kapora'
            ? 'Kapora isteyince bazıları vazgeçer ama gelenler kesin gelir.'
            : 'Her arayanda kart açılır; akşam saatine zam isteyebilirsin.'}
      </p>
    </Card>
  );
}

export function SahaView() {
  const [open, setOpen] = useState<string | null>(null);
  const setTab = useGame((x) => x.setTab);
  const onPick = (w: string) => {
    if (isTesis(w)) setOpen(w);
    else if (w === 'kahvehane' || w === 'yikama' || w === 'lastikci') setTab('yatirim');
  };
  return (
    <div className="stack">
      <PitchScene onPick={onPick} />
      <TutorialCard />
      <Ticker />
      <JobsCard />
      <Slots />
      <TesisGrid onOpen={setOpen} />
      <BranchesCard />
      {open && <TesisSheet k={open as never} onClose={() => setOpen(null)} />}
    </div>
  );
}
