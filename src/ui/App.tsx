import { useEffect, useRef, useState } from 'react';
import type { LucideIcon } from 'lucide-react';
import { Car, CarFront, Download, FastForward, Goal, HardHat, Moon, Pause, Play, Scale, Store, Volume2, VolumeX, Wallet } from 'lucide-react';
import { clean, Ico } from './icons';
import { clock, DAY_END, DIFFICULTY, finance, money, moneyShort, SCENARIO_INTRO, WEEKDAYS, weekday, type Difficulty } from '../engine';
import { useGame, useS, type Tab } from './store';
import { isMuted, setMuted } from './sfx';
import { canPromptInstall, isIOS, isStandalone, onInstallChange, promptInstall } from './pwa';
import { SahaView } from './views/Saha';
import { GaleriView } from './views/Galeri';
import { KasaView } from './views/Kasa';
import { IslerView } from './views/Isler';
import { EkipView } from './views/Ekip';
import { DayReportSheet, EndScreen, EventSheet } from './Sheets';
import { NegotiationSheet } from './Negotiation';

function useTicker() {
  const st = useGame((x) => x.state);
  const speed = useGame((x) => x.speed);
  const ff = useGame((x) => x.ff);
  const dispatch = useGame((x) => x.dispatch);
  const [hidden, setHidden] = useState(document.hidden);
  useEffect(() => {
    const on = () => setHidden(document.hidden);
    document.addEventListener('visibilitychange', on);
    return () => document.removeEventListener('visibilitychange', on);
  }, []);
  const running = !!st && st.phase === 'playing' && !st.activeEvent && !st.negotiation && !hidden && (ff || speed > 0);
  useEffect(() => {
    if (!running) return;
    const id = setInterval(() => dispatch({ type: 'TICK', minutes: ff ? 15 : 5 * speed }), ff ? 45 : 1000);
    return () => clearInterval(id);
  }, [running, ff, speed, dispatch]);
}

function InstallHint() {
  const [, force] = useState(0);
  const [iosTip, setIosTip] = useState(false);
  useEffect(() => {
    const off = onInstallChange(() => force((x) => x + 1));
    return () => {
      off();
    };
  }, []);
  if (isStandalone()) return null;
  if (canPromptInstall())
    return (
      <button className="install" onClick={() => void promptInstall()}>
        <Ico icon={Download} /> Telefona yükle <small>internetsiz oynanır</small>
      </button>
    );
  if (isIOS())
    return iosTip ? (
      <p className="install-tip">Safari'de alttaki <b>Paylaş</b> düğmesine dokun, sonra <b>Ana Ekrana Ekle</b>. Oyun internetsiz çalışır.</p>
    ) : (
      <button className="install" onClick={() => setIosTip(true)}>
        <Ico icon={Download} /> Ana ekrana ekle <small>nasıl?</small>
      </button>
    );
  return null;
}

function Intro() {
  const { newGame, loadSave, hasSave } = useGame();
  const can = hasSave();
  const [pick, setPick] = useState(false);
  const [d, setD] = useState<Difficulty>('normal');
  return (
    <div className="intro">
      <div className="intro-badge">ESNAF</div>
      <h1>Galeri & Halı Saha</h1>
      <p className="intro-sub">Nakit dar, senet yakın. Günü kurtar.</p>
      {!pick ? (
        <div className="intro-story">
          {SCENARIO_INTRO.map((p, i) => (
            <p key={i}>{p}</p>
          ))}
        </div>
      ) : (
        <div className="diffs">
          {(Object.keys(DIFFICULTY) as Difficulty[]).map((k) => (
            <button key={k} className={`diff ${d === k ? 'on' : ''}`} onClick={() => setD(k)}>
              <b>{DIFFICULTY[k].label}</b>
              <small>{DIFFICULTY[k].desc}</small>
              <span>Kasa {money(DIFFICULTY[k].startCash)} · senetler %{Math.round(DIFFICULTY[k].debtMul * 100)}</span>
            </button>
          ))}
        </div>
      )}
      <InstallHint />
      <div className="intro-actions">
        {!pick && can && (
          <button className="btn primary big" onClick={() => loadSave()}>
            Kaldığın yerden devam
          </button>
        )}
        {!pick ? (
          <button className={`btn big ${can ? '' : 'primary'}`} onClick={() => setPick(true)}>
            {can ? 'Yeni oyun (kayıt silinir)' : 'Kepengi aç'}
          </button>
        ) : (
          <>
            <button className="btn primary big" onClick={() => newGame(d)}>
              {DIFFICULTY[d].label} başla
            </button>
            <button className="btn ghost" onClick={() => setPick(false)}>Geri</button>
          </>
        )}
      </div>
    </div>
  );
}

function MuteBtn() {
  const [m, setM] = useState(isMuted());
  return (
    <button className="tb-mute" onClick={() => { setMuted(!m); setM(!m); }} aria-label={m ? 'Sesi aç' : 'Sesi kapat'}>
      <Ico icon={m ? VolumeX : Volume2} size={16} />
    </button>
  );
}

function TopBar() {
  const s = useS();
  const { speed, setSpeed, quit } = useGame();
  const next = finance.openNotes(s, 'borc')[0];
  const dueIn = next ? next.dueDay - s.day : null;
  const nextAmt = next ? finance.openNotes(s, 'borc').filter((n) => n.dueDay === next.dueDay).reduce((a, n) => a + n.amount, 0) : 0;
  const progress = (s.minute - 480) / (DAY_END - 480);
  return (
    <header className="topbar">
      <div className="tb-row">
        <button className="tb-day" onClick={() => confirm('Ana menüye dön? (Oyun kayıtlı)') && quit()}>
          <b>Gün {s.day}<small>/{finance.seasonEnd(s)}</small></b>
          <span>{WEEKDAYS[weekday(s.day)]} · {finance.season(s) > 1 ? `S${finance.season(s)} · ` : ''}{DIFFICULTY[s.difficulty ?? 'normal'].label}</span>
        </button>
        <div className="tb-clock">{clock(s.minute)}</div>
        <MuteBtn />
        <div className="tb-speed">
          {([0, 1, 2] as const).map((v) => (
            <button key={v} className={speed === v ? 'on' : ''} onClick={() => setSpeed(v)} aria-label={['Duraklat', 'Normal', 'Hızlı'][v]}>
              <Ico icon={[Pause, Play, FastForward][v]} size={14} />
            </button>
          ))}
        </div>
      </div>
      <div className="tb-progress">
        <i style={{ width: `${progress * 100}%` }} />
      </div>
      <div className="tb-stats">
        <div className={`stat ${s.cash < 0 ? 'bad' : ''}`}>
          <small>Kasa</small>
          <b>{moneyShort(s.cash)}</b>
          <CashDelta cash={s.cash} />
        </div>
        <div className={`stat ${dueIn !== null && dueIn <= 1 ? 'warn' : ''}`}>
          <small>{next ? `Senet · ${dueIn === 0 ? 'bugün!' : `${dueIn} gün`}` : 'Senet yok'}</small>
          <b>{next ? moneyShort(nextAmt) : '—'}</b>
        </div>
        <Meter label="Güven" v={s.trust} />
        <Meter label="Memnun." v={s.satisfaction} />
      </div>
    </header>
  );
}

function MomentPop() {
  const { moment, dropMoment } = useGame();
  useEffect(() => {
    if (!moment) return;
    const t = setTimeout(dropMoment, 2200);
    return () => clearTimeout(t);
  }, [moment, dropMoment]);
  if (!moment) return null;
  return (
    <button className={`moment ${moment.tone}`} key={moment.id} onClick={dropMoment}>
      <span className="moment-ico"><Ico icon={moment.icon === 'sale' ? CarFront : Scale} size={34} /></span>
      <b>{moment.title}</b>
      <small>{moment.sub}</small>
    </button>
  );
}

function Toasts() {
  const { toasts, dropToast } = useGame();
  useEffect(() => {
    if (!toasts.length) return;
    const t = setTimeout(() => dropToast(toasts[0].id), 2800);
    return () => clearTimeout(t);
  }, [toasts, dropToast]);
  return (
    <div className="toasts" aria-live="polite">
      {toasts.map((t) => (
        <div key={t.id} className={`toast ${t.tone}`}>{clean(t.text)}</div>
      ))}
    </div>
  );
}

function CashDelta({ cash }: { cash: number }) {
  const prev = useRef(cash);
  const [d, setD] = useState<{ v: number; k: number } | null>(null);
  useEffect(() => {
    const diff = cash - prev.current;
    prev.current = cash;
    if (Math.abs(diff) >= 100) setD({ v: diff, k: Date.now() });
  }, [cash]);
  if (!d) return null;
  return (
    <span key={d.k} className={`cash-delta ${d.v > 0 ? 'good' : 'bad'}`} onAnimationEnd={() => setD(null)}>
      {d.v > 0 ? '+' : '−'}{moneyShort(Math.abs(d.v))}
    </span>
  );
}

function Meter({ label, v }: { label: string; v: number }) {
  const tone = v < 25 ? 'bad' : v < 50 ? 'warn' : 'good';
  return (
    <div className="stat meter">
      <small>{label}</small>
      <div className={`bar ${tone}`}>
        <i style={{ width: `${v}%` }} />
      </div>
      <b>{Math.round(v)}</b>
    </div>
  );
}

const TABS: { id: Tab; icon: LucideIcon; label: string }[] = [
  { id: 'saha', icon: Goal, label: 'Saha' },
  { id: 'galeri', icon: Car, label: 'Galeri' },
  { id: 'kasa', icon: Wallet, label: 'Kasa' },
  { id: 'yatirim', icon: Store, label: 'İşler' },
  { id: 'ekip', icon: HardHat, label: 'Ekip' },
];

function BottomNav() {
  const { tab, setTab, ff, setFF } = useGame();
  const s = useS();
  const evening = s.minute >= 18 * 60;
  return (
    <nav className="bottomnav">
      {TABS.map((t) => (
        <button key={t.id} className={tab === t.id ? 'on' : ''} onClick={() => setTab(t.id)} aria-label={t.label}>
          <span><Ico icon={t.icon} size={21} /></span>
          <small>{t.label}</small>
        </button>
      ))}
      <button className={`endday ${ff ? 'on' : ''} ${evening ? 'pulse' : ''}`} onClick={() => setFF(!ff)} aria-label={ff ? 'Durdur' : 'Günü bitir'}>
        <span><Ico icon={ff ? Pause : Moon} size={20} /></span>
        <small>{ff ? 'Durdur' : 'Günü bitir'}</small>
      </button>
    </nav>
  );
}

function Game() {
  useTicker();
  const s = useS();
  const tab = useGame((x) => x.tab);
  return (
    <>
      <TopBar />
      <main className="content" key={tab}>
        {tab === 'saha' && <SahaView />}
        {tab === 'galeri' && <GaleriView />}
        {tab === 'kasa' && <KasaView />}
        {tab === 'yatirim' && <IslerView />}
        {tab === 'ekip' && <EkipView />}
      </main>
      <BottomNav />
      <Toasts />
      <MomentPop />
      {s.negotiation && <NegotiationSheet />}
      {s.activeEvent && !s.negotiation && <EventSheet />}
      {s.phase === 'dayEnd' && <DayReportSheet />}
      {s.phase === 'over' && <EndScreen />}
    </>
  );
}

export default function App() {
  const has = useGame((x) => !!x.state);
  return <div className="phone">{has ? <Game /> : <Intro />}</div>;
}
