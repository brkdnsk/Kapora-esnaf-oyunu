import { NameCard } from '../SahaAdi';
import { career, clock, gunduz, hourLabel, kompleks, kulup, lig, money, moneyShort, pitch, sube, tesis, weekday, malzeme, tasinma } from '../../engine';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Building2, CircleCheck, ClipboardList, Lock, Settings2, Shield, Trophy, Warehouse, X } from 'lucide-react';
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
import { useGame, useS, type SahaPanel } from '../store';
import { ActionDock } from '../Tezgah';
import { TutorialCard } from '../Tutorial';
import { JobsCard, RulesCard, useJobCheer, WeeklyCard } from '../Career';
import { AboneChip, AboneSheet } from '../Abone';


function Ticker() {
  const s = useS();
  const [i, setI] = useState(0);
  const openHub = useGame((x) => x.openHub);
  const recent = s.log.slice(-4).reverse();
  useEffect(() => { setI(0); }, [s.log.length]);
  useEffect(() => {
    if (recent.length < 2) return;
    const t = setInterval(() => setI((x) => (x + 1) % recent.length), 4200);
    return () => clearInterval(t);
  }, [recent.length]);
  const l = recent[i];
  if (!l) return null;
  return (
    <div className={`ticker ${l.tone}`} role="button" aria-label="Tüm olaylar" onClick={() => openHub('isler')}>
      <time>{clock(l.minute)}</time>
      <span key={`${l.day}-${l.minute}-${i}`}>{clean(l.text)}</span>
      <small className="tick-more">Tümü</small>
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
  const [subs, setSubs] = useState(false);
  const filled = s.pitch.slots.filter((x) => x.status !== 'bos' && x.status !== 'iptal').length;
  const cur = s.pitch.slots.find((x) => x.hour === sel);
  const day = s.pitch.slots.some((x) => x.hour < 19);
  const nextH = pitch.nextDayHour(s);
  return (
    <Card title={day ? 'Bugünkü maçlar' : 'Bu akşam'} right={<><span className="chip">{filled}/{s.pitch.slots.length} saat dolu</span><button className="icon-btn" onClick={() => setSettings(true)} aria-label="Saha ayarları"><Ico icon={Settings2} size={16} /></button></>}>
      <div className="strip" style={{ gridTemplateColumns: `repeat(${s.pitch.slots.length}, 1fr)` }}>
        {s.pitch.slots.map((sl) => (
          <button key={sl.hour} className={`${sl.status}${sl.regular ? ' abone' : ''}`} onClick={() => setSel(sel === sl.hour ? null : sl.hour)}>
            <time>{hourLabel(sl.hour).slice(0, 2)}</time>
            <small>{sl.status === 'bos' ? (sl.callPending ? 'Telefon' : 'Boş') : sl.status === 'oynaniyor' ? 'Sahada' : sl.status === 'oynandi' ? '✓ ' + money(sl.price).replace(/\s₺/, '') : sl.status === 'iptal' ? 'İptal' : sl.status === 'gelmedi' ? 'Gelmedi' : sl.teamName.split(' ')[0]}</small>
          </button>
        ))}
      </div>
      <Daytime />
      {nextH && <p className="day-next">Ek tesislere {nextH.need} seviye daha yatırım yap, {hourLabel(nextH.hour)} maç saati açılsın{nextH.hour === 16 && s.pitch.extras?.okul ? ' (hafta içi okul kullanır)' : ''}.</p>}
      {cur && (
        <div className="strip-detail">
          <b>{hourLabel(cur.hour)} · {cur.teamName || 'Boş saat'}</b>
          <span>{cur.status === 'bos' ? `Talep ${pitch.demand(s, cur.hour) > 1.1 ? 'yüksek' : pitch.demand(s, cur.hour) > 0.7 ? 'orta' : 'düşük'}, fiyat ${money(s.pitch.basePrice)}` : `${money(cur.price)}${cur.regular ? ', abone takım (sabit fiyat)' : ''}${cur.deposit > 0 ? ', kaporalı' : ''}${cur.captain ? `, kaptan ${cur.captain}` : ''}`}</span>
        </div>
      )}
      {subs && <AboneSheet onClose={() => setSubs(false)} />}
      {settings && (
        <Overlay onClose={() => setSettings(false)}>
            <PriceControl />
            <AboneChip onOpen={() => { setSettings(false); setSubs(true); }} />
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
  const lo = pitch.estimate(s, Math.max(tasinma.priceMin(s), p - 200));
  const hi = pitch.estimate(s, Math.min(tasinma.priceMax(s), p + 200));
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
        <Btn onClick={() => set(p - 100)} disabled={p <= tasinma.priceMin(s)}>−100</Btn>
        <div className="stepper-v">
          <b>{money(p)}</b>
          <small>{p < 2300 ? 'Ucuz, çok arar' : p > 3000 ? 'Pahalı, az arar' : 'Piyasa fiyatı'}</small>
        </div>
        <Btn onClick={() => set(p + 100)} disabled={p >= tasinma.priceMax(s)}>+100</Btn>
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
      <p className="note">İptal kararı en çok 5 günde bir sana sorulur; arada bu kural işler. Kaporayı iade eder, takımın gönlü kalmaz.</p>
    </Card>
  );
}

const PANEL_TITLE: Record<SahaPanel, string> = { isler: 'Görevler', tesis: 'Tesisler', lig: 'Lig', kulup: 'Kulüp', sube: 'Kompleks ve şubeler' };

/** Sahnenin altındaki yuvarlak simgeler: her biri bir bölümü açar */
function Places() {
  const s = useS();
  const openHub = useGame((x) => x.openHub);
  const c = s.career;
  const jobs = c && c.jobsDay === s.day ? c.jobs : [];
  const done = jobs.filter((j) => j.done).length;
  const { fresh, cheer } = useJobCheer();
  const worn = (['zemin', 'isik', 'soyunma', 'kantin'] as const).some((k) => s.pitch.facilities[k].condition < 40)
    || tesis.EXTRA_KEYS.some((k) => (tesis.extraOf(s, k)?.condition ?? 100) < 40);
  const brBad = sube.branches(s).some((b) => b.condition < 40);
  const all: { k: SahaPanel; label: string; icon: typeof Shield; locked?: boolean; dot?: 'bad' | 'gold'; count?: string }[] = [
    { k: 'isler', label: 'Görevler', icon: ClipboardList, count: jobs.length ? `${done}/${jobs.length}` : undefined },
    { k: 'tesis', label: 'Tesisler', icon: Warehouse, dot: worn || malzeme.lowStock(s) ? 'bad' : undefined },
    { k: 'lig', label: 'Lig', icon: Trophy, dot: lig.todayFix(s)?.today ? 'gold' : undefined },
    { k: 'kulup', label: s.club ? s.club.name : 'Kulüp', icon: Shield, locked: !s.club && !!kulup.clubLocked(s), dot: kulup.isMatchDay(s) ? 'gold' : undefined },
    { k: 'sube', label: 'Kompleks', icon: Building2, locked: !sube.branches(s).length && !!sube.branchLocked(s) && !!kompleks.kompleksLocked(s), dot: brBad || (s.pitch.kompleks?.level && s.pitch.kompleks.condition < 40) ? 'bad' : undefined },
  ];
  // kademeli açılış: henüz zamanı gelmemiş bölümler görünmez
  const items = all.filter((t) => t.k === 'isler' || t.k === 'tesis' || isOpen(s, t.k === 'sube' ? 'kompleks' : t.k));
  return (
    <div className="places">
      {items.map((t) => (
        <button key={t.k} data-hub={t.k} className={t.locked ? 'locked' : ''} onClick={() => openHub(t.k)}>
          <span><Ico icon={t.locked ? Lock : t.icon} size={21} />
            {t.dot && <i className={`dot ${t.dot}`} />}
            {t.count && <i key={t.count} className={`cnt ${done === jobs.length ? 'all' : ''}`}>{t.count}</i>}
          </span>
          <small>{t.label}</small>
          {t.k === 'isler' && fresh.length > 0 && jobs[fresh[0]] && (
            <em className="job-pop"><Ico icon={CircleCheck} size={16} /> {cheer ? 'Günün işleri bitti!' : career.jobText(jobs[fresh[0]])}</em>
          )}
        </button>
      ))}
    </div>
  );
}

/** Bölüm paneli: üst bar ve alt menü görünür kalır, oyun akmaya devam eder */
function Panel({ k, onOpen }: { k: SahaPanel; onOpen: (k: string) => void }) {
  const closeHub = useGame((x) => x.closeHub);
  return (
    <div className="saha-panel" role="dialog" aria-label={PANEL_TITLE[k]}>
      <header>
        <h2>{PANEL_TITLE[k]}</h2>
        <button className="icon-btn" onClick={closeHub} aria-label="Sahaya dön"><Ico icon={X} size={18} /></button>
      </header>
      <div className="saha-panel-b" key={k}>
        <div className="stack">
          {k === 'isler' && <><JobsCard /><WeeklyCard /><RulesCard /><EventsCard /></>}
          {k === 'tesis' && <><TesisGrid onOpen={onOpen} /><MalzemeCard /></>}
          {k === 'lig' && <><LigCard /><TakimlarCard /></>}
          {k === 'kulup' && <ClubCard />}
          {k === 'sube' && <><KompleksCard /><BranchesCard /></>}
        </div>
      </div>
    </div>
  );
}

function EventsCard() {
  const s = useS();
  return <Card title="Son olaylar"><LogFeed entries={s.log} limit={8} /></Card>;
}

const SHORT = '(max-height: 700px)';

/** Ana ekran: saha bütün alanı doldurur, bilgiler üstünde yüzer */
export function SahaView() {
  const [open, setOpen] = useState<string | null>(null);
  const setTab = useGame((x) => x.setTab);
  const openHub = useGame((x) => x.openHub);
  const panel = useGame((x) => x.panel);
  // alttaki düğmeler ne kadar yer kaplıyorsa saha o kadar yukarıda dursun
  const hud = useRef<HTMLDivElement>(null);
  const [pad, setPad] = useState(150);
  useLayoutEffect(() => {
    const el = hud.current;
    if (!el) return;
    const upd = () => {
      setPad(el.offsetHeight);
      // yüzen düğmeler ve dayının ipuçları da bu yüksekliğin üstünde dursun
      el.closest<HTMLElement>('.phone')?.style.setProperty('--hud', `${el.offsetHeight}px`);
      // binaların yüksekliği: akşam düğmeleri onların üstünden başlar
      el.closest<HTMLElement>('.phone')?.style.setProperty('--foot', `${Math.round((el.offsetWidth / 360) * 50)}px`);
    };
    upd();
    const ro = new ResizeObserver(upd);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  // kısa ekranda görev şeridi dükkânları kapatmasın: sahanın yanında küçük bir etiket olur
  const [short, setShort] = useState(() => matchMedia(SHORT).matches);
  useEffect(() => {
    const m = matchMedia(SHORT);
    const on = () => setShort(m.matches);
    m.addEventListener('change', on);
    return () => m.removeEventListener('change', on);
  }, []);
  const onPick = (w: string) => {
    if (isTesis(w)) setOpen(w);
    else if (w === 'kompleks') openHub('sube');
    else if (w === 'galeri') setTab('galeri');
    else if (w === 'kahvehane' || w === 'yikama' || w === 'lastikci') setTab('yatirim');
  };
  return (
    <div className="saha">
      <PitchScene onPick={onPick} pad={pad} side={<>{short && <TutorialCard compact />}<NameCard /><AjandaStrip /></>} />
      <div className="saha-top">
        {!short && <TutorialCard />}
        <Ticker />
      </div>
      <div className="saha-hud" ref={hud}>
        <Places />
        <Slots />
      </div>
      <ActionDock />
      {panel && <Panel k={panel} onOpen={setOpen} />}
      {open && <TesisSheet k={open as never} onClose={() => setOpen(null)} />}
    </div>
  );
}
