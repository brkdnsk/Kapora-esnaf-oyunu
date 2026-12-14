import { NameCard } from '../SahaAdi';
import { clock, gunduz, hourLabel, kompleks, kulup, lig, money, moneyShort, pitch, sube, tesis, weekday, malzeme } from '../../engine';
import { useEffect, useRef, useState } from 'react';
import { Building2, Lock, Settings2, Shield, Trophy, Warehouse, X } from 'lucide-react';
import { PitchScene } from '../Scene';
import { AjandaStrip } from '../Ajanda';
import { isOpen } from '../unlocks';
import { isTesis, TesisGrid, TesisSheet } from '../Tesis';
import { MalzemeCard } from '../Malzeme';
import { BranchesCard, KompleksCard } from '../Sube';
import { ClubCard } from '../Kulup';
import { LigCard, TakimlarCard } from '../Lig';
import { clean, Ico } from '../icons';
import { Btn, Card, LogFeed, Overlay } from '../common';
import { useGame, useS } from '../store';
import { TutorialCard } from '../Tutorial';
import { JobsCard, WeeklyCard } from '../Career';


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
  const day = s.pitch.slots.some((x) => x.hour < 19);
  const nextH = pitch.nextDayHour(s);
  return (
    <Card title={day ? 'Bugünkü maçlar' : 'Bu akşam'} right={<><span className="chip">{filled}/{s.pitch.slots.length} dolu</span><button className="icon-btn" onClick={() => setSettings(true)} aria-label="Saha ayarları"><Ico icon={Settings2} size={16} /></button></>}>
      <div className="strip" style={{ gridTemplateColumns: `repeat(${s.pitch.slots.length}, 1fr)` }}>
        {s.pitch.slots.map((sl) => (
          <button key={sl.hour} className={sl.status} onClick={() => setSel(sel === sl.hour ? null : sl.hour)}>
            <time>{hourLabel(sl.hour).slice(0, 2)}</time>
            <small>{sl.status === 'bos' ? (sl.callPending ? 'Telefon' : 'Boş') : sl.status === 'oynaniyor' ? 'Sahada' : sl.status === 'oynandi' ? '✓ ' + money(sl.price).replace(' ₺', '') : sl.status === 'iptal' ? 'İptal' : sl.status === 'gelmedi' ? 'Gelmedi' : sl.teamName.split(' ')[0]}</small>
          </button>
        ))}
      </div>
      <Daytime />
      {nextH && <p className="day-next">Ek tesislere {nextH.need} seviye daha yatırım yap, {hourLabel(nextH.hour)} maç saati açılsın{nextH.hour === 16 && s.pitch.extras?.okul ? ' (hafta içi okul kullanır)' : ''}.</p>}
      {cur && (
        <div className="strip-detail">
          <b>{hourLabel(cur.hour)} · {cur.teamName || 'Boş saat'}</b>
          <span>{cur.status === 'bos' ? `Talep ${pitch.demand(s, cur.hour) > 1.1 ? 'yüksek' : pitch.demand(s, cur.hour) > 0.7 ? 'orta' : 'düşük'}, fiyat ${money(s.pitch.basePrice)}` : `${money(cur.price)}${cur.regular ? ', sabit takım' : ''}${cur.deposit > 0 ? ', kaporalı' : ''}${cur.captain ? `, kaptan ${cur.captain}` : ''}`}</span>
        </div>
      )}
      {settings && (
        <Overlay onClose={() => setSettings(false)}>
            <PriceControl />
            <Btn kind="ghost" onClick={() => setSettings(false)}>Tamam</Btn>
        </Overlay>
      )}
    </Card>
  );
}

/** Fiyatın etkisi: bu fiyatta akşamlar ne kadar dolar, ±200 ₺ ne değiştirir */
function PriceEstimate() {
  const s = useS();
  const p = s.pitch.basePrice;
  const e = pitch.estimate(s, p);
  const lo = pitch.estimate(s, Math.max(pitch.PRICE_MIN, p - 200));
  const hi = pitch.estimate(s, Math.min(pitch.PRICE_MAX, p + 200));
  const pct = (x: number) => `%${Math.round(x * 100)}`;
  const over = Math.max(0, p / 2500 - 1) * 40 - Math.max(0, pitch.quality(s) - 50) * 0.5;
  return (
    <div className="price-est">
      <div className="pe-bar"><i style={{ width: pct(e.fill) }} /></div>
      <div className="pe-row">
        <span>Bugün akşam doluluk tahmini <b>{pct(e.fill)}</b></span>
        <span>Akşam ≈ <b>{moneyShort(e.income)}</b></span>
      </div>
      <small className="muted">
        −200 ₺: {pct(lo.fill)} · {moneyShort(lo.income)} &nbsp;|&nbsp; +200 ₺: {pct(hi.fill)} · {moneyShort(hi.income)}
      </small>
      {over > 0 && <small className="pe-warn">Bu fiyat saha kalitesine göre pahalı: her maçtan sonra memnuniyet düşer, düzenli takımlar küsebilir.</small>}
    </div>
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
      <PriceEstimate />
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
      <h4 className="mini-h">Son dakika iptali</h4>
      <div className="seg">
        {(
          [
            ['bul', 'Yerine takım ara'],
            ['kabul', 'Hayırlısı de'],
          ] as const
        ).map(([k, l]) => (
          <button key={k} className={(s.pitch.cancelRule ?? 'bul') === k ? 'on' : ''} onClick={() => dispatch({ type: 'SET_CANCEL_RULE', rule: k })}>
            {l}
          </button>
        ))}
      </div>
      <p className="note">İptal kararı en çok 3 günde bir sana sorulur; arada bu kural işler. Kaporayı iade eder, takımın gönlü kalmaz.</p>
    </Card>
  );
}

type HubTab = 'tesis' | 'lig' | 'kulup' | 'sube';
let lastHub: HubTab = 'tesis';

/** Tesisler, kulüp ve şubeler: uzun kaydırma yerine üç sekme */
function Hub({ onOpen }: { onOpen: (k: string) => void }) {
  const s = useS();
  const [tab, setTab] = useState<HubTab>(lastHub);
  const pick = (t: HubTab) => { lastHub = t; setTab(t); };
  const req = useGame((x) => x.hubReq);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!req) return;
    pick(req.t);
    setTimeout(() => ref.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 60);
  }, [req?.n]);
  const worn = (['zemin', 'isik', 'soyunma', 'kantin'] as const).some((k) => s.pitch.facilities[k].condition < 40)
    || tesis.EXTRA_KEYS.some((k) => (tesis.extraOf(s, k)?.condition ?? 100) < 40);
  const matchToday = kulup.isMatchDay(s);
  const brBad = sube.branches(s).some((b) => b.condition < 40);
  const all: { k: HubTab; label: string; icon: typeof Shield; locked: boolean; dot?: 'bad' | 'gold' }[] = [
    { k: 'tesis', label: 'Tesisler', icon: Warehouse, locked: false, dot: worn || malzeme.lowStock(s) ? 'bad' : undefined },
    { k: 'lig', label: 'Lig', icon: Trophy, locked: false, dot: lig.todayFix(s)?.today ? 'gold' : undefined },
    { k: 'kulup', label: s.club ? s.club.name : 'Kulüp', icon: Shield, locked: !s.club && !!kulup.clubLocked(s), dot: matchToday ? 'gold' : undefined },
    { k: 'sube', label: 'Kompleks', icon: Building2, locked: !sube.branches(s).length && !!sube.branchLocked(s) && !!kompleks.kompleksLocked(s), dot: brBad || (s.pitch.kompleks?.level && s.pitch.kompleks.condition < 40) ? 'bad' : undefined },
  ];
  // kademeli açılış: henüz zamanı gelmemiş sekmeler görünmez
  const tabs = all.filter((t) => t.k === 'tesis' || isOpen(s, t.k === 'sube' ? 'kompleks' : t.k));
  if (!tabs.some((t) => t.k === tab) && tab !== 'tesis') setTimeout(() => pick('tesis'), 0);
  return (
    <>
      <div className={`hub-tabs ${tabs.length < 2 ? 'solo' : ''}`} role="tablist" ref={ref}>
        {tabs.map((t) => (
          <button key={t.k} role="tab" aria-selected={tab === t.k} className={`${tab === t.k ? 'on' : ''} ${t.locked ? 'locked' : ''}`} onClick={() => pick(t.k)}>
            <Ico icon={t.locked ? Lock : t.icon} size={15} />
            <span>{t.label}</span>
            {t.dot && <i className={`dot ${t.dot}`} />}
          </button>
        ))}
      </div>
      {tab === 'tesis' && <TesisGrid onOpen={onOpen} />}
      {tab === 'tesis' && <MalzemeCard />}
      {tab === 'lig' && <><LigCard /><TakimlarCard /></>}
      {tab === 'kulup' && <ClubCard />}
      {tab === 'sube' && <><KompleksCard /><BranchesCard /></>}
    </>
  );
}

export function SahaView() {
  const [open, setOpen] = useState<string | null>(null);
  const setTab = useGame((x) => x.setTab);
  const openHub = useGame((x) => x.openHub);
  const onPick = (w: string) => {
    if (isTesis(w)) setOpen(w);
    else if (w === 'kompleks') openHub('sube');
    else if (w === 'kahvehane' || w === 'yikama' || w === 'lastikci') setTab('yatirim');
  };
  return (
    <div className="stack">
      <PitchScene onPick={onPick} />
      <NameCard />
      <TutorialCard />
      <Ticker />
      <AjandaStrip />
      <WeeklyCard />
      <JobsCard />
      <Slots />
      <Hub onOpen={setOpen} />
      {open && <TesisSheet k={open as never} onClose={() => setOpen(null)} />}
    </div>
  );
}
