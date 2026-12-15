import logoKoyu from './assets/logo.svg';
import logoAcik from './assets/logo-acik.svg';
import { NamePick, NameSheet } from './SahaAdi';
import { Signpost } from 'lucide-react';
import { useTween } from './common';
import { useEffect, useRef, useState } from 'react';
import type { LucideIcon } from 'lucide-react';
import { Award, BookOpen, Car, MoonStar, SunMedium, CarFront, Download, FastForward, Goal, HardHat, Home, Menu, MessageSquare, Moon, Pause, Play, Scale, Store, Volume2, VolumeX, Save, Upload, Wallet, FileText, Handshake, Smile } from 'lucide-react';
import { clean, Ico } from './icons';
import { CoinFlyers } from './Coins';
import { biz, career, clock, DAY_END, DIFFICULTY, finance, gallery, mevsim, sonsuz, money, moneyShort, SCENARIO_INTRO, WEEKDAYS, weekday, type Difficulty, type GameState } from '../engine';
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
import { HelpSheet } from './Help';
import { CareerSheet, RankStrip, RankUpSheet } from './Career';
import { ActionDock, TezgahGame } from './Tezgah';
import { HuzurPill, HuzurWhy, LifeSheet, PartnerPick } from './Life';
import { loadRecords } from './records';
import { getTheme, setTheme } from './theme';
import { DefterButton } from './Defter';
import { LiveMatch, liveOpen } from './Live';
import { SaveCodeSheet, SoundSheet, WelcomeBack } from './Settings';
import { DayiTip, DayiTour } from './Rehber';
import { MiniHost } from './MiniGames';

function useTicker() {
  const st = useGame((x) => x.state);
  const speed = useGame((x) => x.speed);
  const ff = useGame((x) => x.ff);
  const dispatch = useGame((x) => x.dispatch);
  const paused = useGame((x) => x.menu || x.welcome || !!x.ask || x.careerOpen || x.lifeOpen || x.tezgahOpen || !!x.miniOpen || x.rankUp !== null || x.rehber !== null || x.tip !== null);
  const [hidden, setHidden] = useState(document.hidden);
  useEffect(() => {
    const on = () => setHidden(document.hidden);
    document.addEventListener('visibilitychange', on);
    return () => document.removeEventListener('visibilitychange', on);
  }, []);
  const running = !!st && st.phase === 'playing' && !st.activeEvent && !st.negotiation && !liveOpen(st) && !hidden && !paused && (ff || speed > 0);
  useEffect(() => {
    if (!running) return;
    // Günü bitir: anında atlamaz, normalin 20 katı hızla akar; kararlarda yine durur
    const id = setInterval(() => dispatch({ type: 'TICK', minutes: ff ? 10 : 5 * speed, ff }), ff ? 100 : 1000);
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
  const { newGame, loadSave, hasSave, startDemo, saveInfo } = useGame();
  const demo = typeof location !== 'undefined' && new URLSearchParams(location.search).has('demo');
  const info = saveInfo();
  // kaybedilmiş oyuna "devam" denmez; kazanılmış sezon bir sonrakine geçebilir
  const can = hasSave() && !(info?.over && !info.won);
  const [pick, setPick] = useState(false);
  const [d, setD] = useState<Difficulty>('normal');
  const [help, setHelp] = useState(false);
  const [partner, setPartner] = useState('Elif');
  const [name, setName] = useState('');
  const [codeOpen, setCodeOpen] = useState(false);
  return (
    <div className="intro">
      <h1 className="intro-logo" aria-label="Esnaf: Galeri & Halı Saha">
        <img className="koyu" src={logoKoyu} alt="" />
        <img className="acik" src={logoAcik} alt="" />
      </h1>
      <p className="intro-sub">Nakit dar, senet yakın. Günü kurtar.</p>
      <RecordsCard />
      {!pick ? (
        <div className="intro-story">
          {SCENARIO_INTRO.map((p, i) => (
            <p key={i}>{p}</p>
          ))}
        </div>
      ) : (
        <>
        <NamePick value={name} onChange={setName} />
        <div className="diffs">
          {(Object.keys(DIFFICULTY) as Difficulty[]).map((k) => (
            <button key={k} className={`diff ${d === k ? 'on' : ''}`} onClick={() => setD(k)}>
              <b>{DIFFICULTY[k].label}</b>
              <small>{DIFFICULTY[k].desc}</small>
              <span>Kasa {money(DIFFICULTY[k].startCash)} · senetler %{Math.round(DIFFICULTY[k].debtMul * 100)}</span>
            </button>
          ))}
        </div>
        <PartnerPick value={partner} onChange={setPartner} />
        </>
      )}
      <InstallHint />
      <div className="intro-actions">
        {!pick && can && (
          <button className="btn primary big" onClick={() => loadSave()}>
            {info?.over ? 'Sonraki sezona geç' : 'Kaldığın yerden devam'}
          </button>
        )}
        {!pick ? (
          <button className={`btn big ${can ? '' : 'primary'}`} onClick={() => setPick(true)}>
            {can ? 'Yeni oyun (kayıt silinir)' : 'Kepengi aç'}
          </button>
        ) : (
          <>
            <button className="btn primary big" onClick={() => newGame(d, partner, undefined, name)}>
              {DIFFICULTY[d].label} başla
            </button>
            <button className="btn ghost" onClick={() => setPick(false)}>Geri</button>
          </>
        )}
        {!pick && demo && (
          <button className="btn ghost demo-btn" onClick={() => startDemo()}>
            Deneme kaydı: geç oyun (kayıt silinir)
          </button>
        )}
        {!pick && <DefterButton />}
        {!pick && <button className="btn ghost" onClick={() => setCodeOpen(true)}><Ico icon={Upload} size={16} /> Kayıt kodu yükle</button>}
        {codeOpen && <SaveCodeSheet onClose={() => setCodeOpen(false)} />}
        {!pick && <button className="btn ghost" onClick={() => setHelp(true)}><Ico icon={BookOpen} /> Nasıl oynanır?</button>}
      </div>
      {help && <HelpSheet onClose={() => setHelp(false)} />}
    </div>
  );
}

const FEEDBACK_URL = 'https://github.com/brkdnsk/Kapora-esnaf-oyunu/issues/new';

function RecordsCard() {
  const r = loadRecords();
  if (!r.played) return null;
  return (
    <div className="records">
      <div><small>Oyun</small><b>{r.played}</b></div>
      {r.bestDays > 0 && <div><small>En uzun</small><b>{r.bestDays}. gün</b></div>}
      {r.bestChapter > 1 && <div><small>En iyi bölüm</small><b>{r.bestChapter}</b></div>}
      {(Object.keys(DIFFICULTY) as Difficulty[]).filter((k) => r.best[k] !== undefined).map((k) => (
        <div key={k}><small>Rekor · {DIFFICULTY[k].label}</small><b className="good">{moneyShort(r.best[k]!)}</b></div>
      ))}
    </div>
  );
}

function MenuSheet() {
  const { setMenu, quit, setCareer } = useGame();
  const s = useS();
  const [m, setM] = useState(isMuted());
  const [th, setTh] = useState(getTheme());
  const [help, setHelp] = useState<null | 'nasil' | 'sozluk'>(null);
  const [sub, setSub] = useState<null | 'ses' | 'kod' | 'ad'>(null);
  if (help) return <HelpSheet start={help} onClose={() => setHelp(null)} />;
  if (sub === 'ses') return <SoundSheet onClose={() => { setSub(null); setM(isMuted()); }} />;
  if (sub === 'ad') return <NameSheet onClose={() => setSub(null)} />;
  if (sub === 'kod') return <SaveCodeSheet state={s} onClose={() => setSub(null)} />;
  return (
    <div className="overlay top" onClick={() => setMenu(false)}>
      <div className="sheet menu" onClick={(e) => e.stopPropagation()}>
        <div className="menu-h">
          <small>Oyun duraklatıldı</small>
          <h2>{s.sahaAdi ?? `Gün ${s.day}`} · {clock(s.minute)}</h2>
          <span className="muted">{DIFFICULTY[s.difficulty ?? 'normal'].label} · {s.day}. gün · bölüm {career.chapterNo(s)} · oyun kayıtlı</span>
        </div>
        <button className="btn primary big" onClick={() => setMenu(false)}><Ico icon={Play} /> Devam et</button>
        <div className="menu-grid">
          <button className="menu-item" onClick={() => { setMenu(false); setCareer(true); }}><Ico icon={Award} size={20} /><span>Kariyer ve rütbe</span></button>
          <button className="menu-item" onClick={() => setHelp('nasil')}><Ico icon={BookOpen} size={20} /><span>Nasıl oynanır</span></button>
          <button className="menu-item" onClick={() => setSub('ad')}><Ico icon={Signpost} size={20} /><span>Sahanın adı</span></button>
          <button className="menu-item" onClick={() => useGame.getState().startRehber()}><Ico icon={MessageSquare} size={20} /><span>Dayının turu</span></button>
          <button className="menu-item" onClick={() => setHelp('sozluk')}><Ico icon={Scale} size={20} /><span>Esnaf sözlüğü</span></button>
          <button className="menu-item" onClick={() => setSub('ses')}><Ico icon={m ? VolumeX : Volume2} size={20} /><span>Ses, müzik, hafif mod</span></button>
          <button className="menu-item" onClick={() => setSub('kod')}><Ico icon={Save} size={20} /><span>Kayıt kodu (yedek)</span></button>
          <button className="menu-item" onClick={() => { const n = th === 'light' ? 'dark' : 'light'; setTheme(n); setTh(n); }}><Ico icon={th === 'light' ? SunMedium : MoonStar} size={20} /><span>Tema: {th === 'light' ? 'Gündüz' : 'Gece'}</span></button>
          <a className="menu-item" href={FEEDBACK_URL} target="_blank" rel="noreferrer"><Ico icon={MessageSquare} size={20} /><span>Geri bildirim</span></a>
        </div>
        <button className="btn ghost big" onClick={() => quit()}><Ico icon={Home} /> Ana menüye dön</button>
      </div>
    </div>
  );
}

function AskSheet() {
  const { ask, closeAsk } = useGame();
  if (!ask) return null;
  return (
    <div className="overlay top" onClick={closeAsk}>
      <div className="sheet ask" onClick={(e) => e.stopPropagation()}>
        <h2>{ask.title}</h2>
        {ask.text && <p className="ask-text">{ask.text}</p>}
        <div className="ask-actions">
          <button className="btn ghost" onClick={closeAsk}>Vazgeç</button>
          <button className={`btn ${ask.danger ? 'danger' : 'primary'}`} onClick={() => { closeAsk(); ask.onOk(); }}>{ask.ok}</button>
        </div>
      </div>
    </div>
  );
}

function TopBar() {
  const s = useS();
  const { speed, setSpeed, setMenu, setTab } = useGame();
  const next = finance.openNotes(s, 'borc')[0];
  const dueIn = next ? next.dueDay - s.day : null;
  const nextAmt = next ? finance.openNotes(s, 'borc').filter((n) => n.dueDay === next.dueDay).reduce((a, n) => a + n.amount, 0) : 0;
  const progress = (s.minute - 480) / (DAY_END - 480);
  // kasa rakamı akarak değişir; akarken yeşil/kırmızı parlar
  const cashShown = useTween(s.cash, 650);
  const moving = Math.abs(cashShown - s.cash) >= 1 ? (s.cash > cashShown ? 'up' : 'down') : '';
  return (
    <header className="topbar">
      <div className="tb-row">
        <button className="tb-day" onClick={() => setMenu(true)}>
          <b>Gün {s.day}<small>{s.endless ? ` · ${sonsuz.weekNo(s)}. hf` : `/${finance.seasonEnd(s)}`}</small></b>
          <span>{s.sahaAdi ? <em className="tb-name">{s.sahaAdi}</em> : DIFFICULTY[s.difficulty ?? 'normal'].label} · {WEEKDAYS[weekday(s.day)]} · <em className={`mv mv-${mevsim.mevsimOf(s)}`}>{mevsim.MEVSIM[mevsim.mevsimOf(s)].label}</em></span>
        </button>
        <div className="tb-clock">{clock(s.minute)}</div>
        <button className="tb-menu" onClick={() => setMenu(true)} aria-label="Menü"><Ico icon={Menu} size={18} /></button>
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
      <div className="tb-row">
        <RankStrip />
        <HuzurPill />
      </div>
      <HuzurWhy />
      <div className="tb-stats">
        <div className={`stat cash ${s.cash < 0 ? 'bad' : ''} ${moving ? `flow-${moving}` : ''}`}>
          <span className="res-ico coin" aria-hidden>₺</span>
          <small>Kasa</small>
          <b>{moneyShort(Math.round(cashShown))}</b>
          <CashDelta cash={s.cash} />
        </div>
        <button className={`stat due ${dueIn !== null && dueIn <= 1 ? 'warn' : ''} ${next && s.cash < nextAmt ? 'short' : ''}`} onClick={() => setTab('kasa')} aria-label="Sıradaki borç senedi">
          <span className="res-ico doc" aria-hidden><Ico icon={FileText} size={13} /></span>
          <small>{next ? (dueIn === 0 ? 'Borç bu gece!' : dueIn === 1 ? 'Borç yarın' : `Borç · ${dueIn} gün`) : 'Borç yok'}</small>
          <b>{next ? moneyShort(nextAmt) : '—'}</b>
          {/* kasan bu borcu ne kadar karşılıyor */}
          {next && <i className="due-bar" title={s.cash >= nextAmt ? 'Kasan yetiyor' : `${moneyShort(nextAmt - s.cash)} eksik`}><b style={{ width: `${Math.max(4, Math.min(100, (s.cash / nextAmt) * 100))}%` }} /></i>}
        </button>
        <Meter label="Güven" v={s.trust} icon={Handshake} kind="trust" />
        <Meter label="Memnun" v={s.satisfaction} icon={Smile} kind="sat" />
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
      <span className="moment-ico"><Ico icon={moment.icon === 'sale' ? CarFront : moment.icon === 'rank' ? Award : Scale} size={34} /></span>
      <b>{moment.title}</b>
      <small>{moment.sub}</small>
    </button>
  );
}

function Toasts() {
  const { toasts, dropToast, moment } = useGame();
  const s = useS();
  // pazarlık, karar kartı ya da kutlama açıkken bildirim bekler
  const blocked = !!s.negotiation || !!s.activeEvent || !!moment || s.phase !== 'playing';
  const t0 = toasts[0];
  useEffect(() => {
    if (!t0 || blocked) return;
    const t = setTimeout(() => dropToast(t0.id), 2600);
    return () => clearTimeout(t);
  }, [t0, blocked, dropToast]);
  if (!t0 || blocked) return null;
  return (
    <div className="toasts" aria-live="polite">
      <button key={t0.id} className={`toast ${t0.tone}`} onClick={() => dropToast(t0.id)}>
        {clean(t0.text)}
        {toasts.length > 1 && <small className="toast-more">+{toasts.length - 1}</small>}
      </button>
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

function Meter({ label, v, icon, kind }: { label: string; v: number; icon: LucideIcon; kind: string }) {
  const tone = v < 25 ? 'bad' : v < 50 ? 'warn' : 'good';
  return (
    <div className="stat meter">
      <span className={`res-ico ${kind}`} aria-hidden><Ico icon={icon} size={13} /></span>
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
  { id: 'kasa', icon: Wallet, label: 'Hesap' },
  { id: 'yatirim', icon: Store, label: 'İşler' },
  { id: 'ekip', icon: HardHat, label: 'Ekip' },
];

type Badge = { kind: 'alert' | 'new'; n?: number } | null;
/** Sekme rozetleri: "alert" bir şey ters gidiyor, "new" bakılmamış yenilik var */
function badgeSigs(s: GameState): Partial<Record<Tab, string>> {
  return {
    galeri: s.gallery.offers.map((o) => o.id).join(','),
    ekip: s.candidates.map((c) => c.id).join(','),
    yatirim: biz.BIZ_IDS.filter((id) => !biz.owns(s, id) && !biz.canOpen(s, id, true)).join(','),
  };
}
function badges(s: GameState, seen: Partial<Record<Tab, string>>, newTabs: Tab[] = []): Record<Tab, Badge> {
  const due = finance.openNotes(s, 'borc').filter((n) => n.dueDay - s.day <= 1);
  const dueSum = due.reduce((a, n) => a + n.amount, 0);
  const sig = badgeSigs(s);
  const fresh = (t: Tab, n: number): Badge => (sig[t] && sig[t] !== seen[t] ? { kind: 'new', n } : null);
  return {
    saha: Object.values(s.pitch.facilities).some((f) => f.condition < 35) ? { kind: 'alert' } : newTabs.includes('saha') ? { kind: 'new' } : null,
    galeri: !gallery.galleryOpen(s) ? null : s.gallery.vehicles.some((v) => v.status === 'stokta' && !v.listPrice) ? { kind: 'alert' } : fresh('galeri', s.gallery.offers.length),
    kasa: due.length && s.cash < dueSum ? { kind: 'alert' } : newTabs.includes('kasa') ? { kind: 'new' } : null,
    yatirim: fresh('yatirim', 0) ?? (newTabs.includes('yatirim') ? { kind: 'new' } : null),
    ekip: fresh('ekip', 0) ?? (newTabs.includes('ekip') ? { kind: 'new' } : null),
  };
}

function BottomNav() {
  const { tab, setTab, ff, setFF, newTabs } = useGame();
  const s = useS();
  const evening = s.minute >= 18 * 60;
  const [seen, setSeen] = useState<Partial<Record<Tab, string>>>({});
  const cur = badgeSigs(s)[tab];
  useEffect(() => {
    if (cur !== undefined && seen[tab] !== cur) setSeen((x) => ({ ...x, [tab]: cur }));
  }, [tab, cur, seen]);
  const b = badges(s, seen, newTabs);
  return (
    <nav className="bottomnav">
      {TABS.map((t) => (
        <button key={t.id} data-tab={t.id} className={tab === t.id ? 'on' : ''} onClick={() => setTab(t.id)} aria-label={t.label}>
          <span><Ico icon={t.icon} size={21} />{b[t.id] && tab !== t.id && <i className={`badge ${b[t.id]!.kind}`}>{b[t.id]!.n || ''}</i>}</span>
          <small>{t.label}</small>
        </button>
      ))}
      {ff && <p className="ff-note">Hızlı geçiyorsun: kapıya gelen müşteri, telefon ve maç sonu teklifleri seni bulamaz.</p>}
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
  const menu = useGame((x) => x.menu);
  const welcome = useGame((x) => x.welcome);
  const careerOpen = useGame((x) => x.careerOpen);
  const lifeOpen = useGame((x) => x.lifeOpen);
  const tezgahOpen = useGame((x) => x.tezgahOpen);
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
      <ActionDock />
      <BottomNav />
      <Toasts />
      <MomentPop />
      <CoinFlyers />
      {s.negotiation && <NegotiationSheet />}
      {liveOpen(s) ? <LiveMatch /> : s.activeEvent && !s.negotiation && <EventSheet />}
      {s.phase === 'dayEnd' && <DayReportSheet />}
      {s.phase === 'over' && <EndScreen />}
      {menu && <MenuSheet />}
      {welcome && !menu && <WelcomeBack />}
      {careerOpen && <CareerSheet />}
      {lifeOpen && <LifeSheet />}
      <RankUpSheet />
      {tezgahOpen && <TezgahGame />}
      <MiniHost />
      <AskSheet />
      <DayiTip />
      <DayiTour />
    </>
  );
}

export default function App() {
  const has = useGame((x) => !!x.state);
  return <div className="phone">{has ? <Game /> : <Intro />}</div>;
}
