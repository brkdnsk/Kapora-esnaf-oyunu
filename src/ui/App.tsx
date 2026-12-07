import { useEffect, useState } from 'react';
import { clock, DAY_END, DIFFICULTY, finance, MAX_DAY, money, moneyShort, SCENARIO_INTRO, WEEKDAYS, weekday, type Difficulty } from '../engine';
import { useGame, useS, type Tab } from './store';
import { SahaView } from './views/Saha';
import { GaleriView } from './views/Galeri';
import { KasaView } from './views/Kasa';
import { YatirimView } from './views/Yatirim';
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

function TopBar() {
  const s = useS();
  const { speed, setSpeed, quit } = useGame();
  const debt = finance.totalDebt(s);
  const next = finance.openNotes(s, 'borc')[0];
  const dueIn = next ? next.dueDay - s.day : null;
  const progress = (s.minute - 480) / (DAY_END - 480);
  return (
    <header className="topbar">
      <div className="tb-row">
        <button className="tb-day" onClick={() => confirm('Ana menüye dön? (Oyun kayıtlı)') && quit()}>
          <b>Gün {s.day}</b>
          <span>/{MAX_DAY} · {WEEKDAYS[weekday(s.day)]} · {DIFFICULTY[s.difficulty ?? 'normal'].label}</span>
        </button>
        <div className="tb-clock">{clock(s.minute)}</div>
        <div className="tb-speed">
          {([0, 1, 2] as const).map((v) => (
            <button key={v} className={speed === v ? 'on' : ''} onClick={() => setSpeed(v)} aria-label={['Duraklat', 'Normal', 'Hızlı'][v]}>
              {['⏸', '▶', '⏩'][v]}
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
        </div>
        <div className={`stat ${dueIn !== null && dueIn <= 1 ? 'warn' : ''}`}>
          <small>Borç{dueIn !== null ? ` · ${dueIn === 0 ? 'bugün!' : `${dueIn}g`}` : ''}</small>
          <b>{moneyShort(debt)}</b>
        </div>
        <Meter label="Güven" v={s.trust} />
        <Meter label="Memnun." v={s.satisfaction} />
      </div>
    </header>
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

const TABS: { id: Tab; icon: string; label: string }[] = [
  { id: 'saha', icon: '⚽', label: 'Saha' },
  { id: 'galeri', icon: '🚗', label: 'Galeri' },
  { id: 'kasa', icon: '🧾', label: 'Kasa' },
  { id: 'yatirim', icon: '📈', label: 'Yatırım' },
  { id: 'ekip', icon: '👷', label: 'Ekip' },
];

function BottomNav() {
  const { tab, setTab, ff, setFF } = useGame();
  const s = useS();
  const evening = s.minute >= 18 * 60;
  return (
    <nav className="bottomnav">
      {TABS.map((t) => (
        <button key={t.id} className={tab === t.id ? 'on' : ''} onClick={() => setTab(t.id)}>
          <span>{t.icon}</span>
          <small>{t.label}</small>
        </button>
      ))}
      <button className={`endday ${ff ? 'on' : ''} ${evening ? 'pulse' : ''}`} onClick={() => setFF(!ff)}>
        <span>{ff ? '⏸' : '🌙'}</span>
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
        {tab === 'yatirim' && <YatirimView />}
        {tab === 'ekip' && <EkipView />}
      </main>
      <BottomNav />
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
