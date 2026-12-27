import { NameSheet } from './SahaAdi';
import { Intro } from './Intro';
import { Signpost } from 'lucide-react';
import { useTween } from './common';
import { useEffect, useRef, useState } from 'react';
import type { LucideIcon } from 'lucide-react';
import { Award, Shield, BookOpen, Flower2, Leaf, Snowflake, Sun, Car, MoonStar, SunMedium, CarFront, FastForward, Goal, HardHat, Home, Menu, MessageSquare, Moon, Pause, Play, Scale, Store, Volume2, VolumeX, Save, Wallet, FileText, Handshake, Smile } from 'lucide-react';
import { clean, Ico } from './icons';
import { CoinFlyers } from './Coins';
import { biz, career, clock, DAY_END, DIFFICULTY, finance, gallery, kapanis, mevsim, sonsuz, money, moneyShort, weekday, type GameState } from '../engine';
import { useGame, useS, type Tab } from './store';
import { isMuted, setMuted } from './sfx';
import { SahaView } from './views/Saha';
import { GaleriView } from './views/Galeri';
import { KasaView } from './views/Kasa';
import { IslerView } from './views/Isler';
import { EkipView } from './views/Ekip';
import { DayReportSheet, EndScreen, EventSheet } from './Sheets';
import { AdPlaceholder } from './AdPlaceholder';
import { RelocateSheet } from './Tasinma';
import { KartSheet } from './Kart';
import { NegotiationSheet } from './Negotiation';
import { HelpSheet } from './Help';
import { CareerSheet, GoalStrip, RankStrip, RankUpSheet } from './Career';
import { ActionDock, TezgahGame } from './Tezgah';
import { HuzurPill, HuzurWhy, LifeSheet } from './Life';
import { getTheme, setTheme } from './theme';
import { LiveMatch, liveOpen } from './Live';
import { SaveCodeSheet, SoundSheet, WelcomeBack } from './Settings';
import { tabOpen } from './unlocks';
import { DayiTip, DayiTour } from './Rehber';
import { TestSheet } from './TestSheet';
import { startSay } from './testOzeti';
import { GAME_URL } from './paylas';
import { isNative } from './native';
import { MiniHost } from './MiniGames';

function useTicker() {
  const st = useGame((x) => x.state);
  const speed = useGame((x) => x.speed);
  const ff = useGame((x) => x.ff);
  const dispatch = useGame((x) => x.dispatch);
  const paused = useGame((x) => x.menu || x.welcome || !!x.ask || x.careerOpen || x.relocateOpen || !!x.cardOpen || x.lifeOpen || x.tezgahOpen || !!x.miniOpen || x.rankUp !== null || x.rehber !== null || x.tip !== null);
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

function MenuSheet() {
  const { setMenu, quit, setCareer } = useGame();
  const s = useS();
  const [m, setM] = useState(isMuted());
  const [th, setTh] = useState(getTheme());
  const [help, setHelp] = useState<null | 'nasil' | 'sozluk'>(null);
  const [sub, setSub] = useState<null | 'ses' | 'kod' | 'ad' | 'gorus'>(null);
  if (help) return <HelpSheet start={help} onClose={() => setHelp(null)} />;
  if (sub === 'ses') return <SoundSheet onClose={() => { setSub(null); setM(isMuted()); }} />;
  if (sub === 'gorus') return <TestSheet onClose={() => setSub(null)} />;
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
          <button className="menu-item" onClick={() => setSub('gorus')}><Ico icon={MessageSquare} size={20} /><span>Görüş gönder</span></button>
          <a className="menu-item" href={isNative ? `${GAME_URL}gizlilik.html` : './gizlilik.html'} target="_blank" rel="noreferrer"><Ico icon={Shield} size={20} /><span>Gizlilik</span></a>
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

const WEEKDAYS_SHORT = ['Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt', 'Paz'];
const MEVSIM_ICON = { ilkbahar: Flower2, yaz: Sun, sonbahar: Leaf, kis: Snowflake };

function TopBar() {
  const s = useS();
  // sahanın adı varken yer dar: mevsim yazı yerine simgeyle gösterilir
  const mev = mevsim.mevsimOf(s);
  const mevLabel = mevsim.MEVSIM[mev].label;
  const { speed, setSpeed, setMenu, setTab } = useGame();
  const lastSpeed = useRef<1 | 2>(1);
  if (speed) lastSpeed.current = speed;
  const next = finance.openNotes(s, 'borc')[0];
  const dueIn = next ? next.dueDay - s.day : null;
  const nextAmt = next ? finance.openNotes(s, 'borc').filter((n) => n.dueDay === next.dueDay).reduce((a, n) => a + n.amount, 0) : 0;
  // 7 günün senetleri ayrılınca gerçekten harcanabilir para
  const free = finance.freeCash(s, 7);
  const progress = (s.minute - 480) / (DAY_END - 480);
  // kasa rakamı akarak değişir; akarken yeşil/kırmızı parlar
  const cashShown = useTween(s.cash, 650);
  const moving = Math.abs(cashShown - s.cash) >= 1 ? (s.cash > cashShown ? 'up' : 'down') : '';
  return (
    <header className="topbar">
      <div className="tb-row">
        <button className="tb-day" onClick={() => setMenu(true)}>
          <b>Gün {s.day}<small>{s.endless ? ` · ${sonsuz.weekNo(s)}. hf` : `/${finance.seasonEnd(s)}`}</small></b>
          <span>{s.sahaAdi ? <em className="tb-name">{s.sahaAdi}</em> : DIFFICULTY[s.difficulty ?? 'normal'].label} · {WEEKDAYS_SHORT[weekday(s.day)]} · <em className={`mv mv-${mev}`} title={mevLabel} aria-label={mevLabel}>{s.sahaAdi ? <Ico icon={MEVSIM_ICON[mev]} size={13} /> : mevLabel}</em></span>
        </button>
        <div className="tb-clock">{clock(s.minute)}</div>
        <button className="tb-menu" onClick={() => setMenu(true)} aria-label="Menü"><Ico icon={Menu} size={18} /></button>
        <div className="tb-speed">
          <button className={speed ? 'on' : 'stop'} onClick={() => setSpeed(speed ? 0 : lastSpeed.current)} aria-label={speed ? 'Duraklat' : 'Oynat'}>
            <Ico icon={speed ? Pause : Play} size={18} />
          </button>
          <button className={speed === 2 ? 'on' : ''} onClick={() => setSpeed(speed === 2 ? 1 : 2)} aria-label={speed === 2 ? 'Normal hıza dön' : 'Hızlandır'}>
            <Ico icon={FastForward} size={18} />
          </button>
        </div>
      </div>
      <div className="tb-progress">
        <i style={{ width: `${progress * 100}%` }} />
      </div>
      {/* ilk gün yalnız ders satırı görünür; rütbe ve huzur ikinci gün gelir */}
      {(s.day > 1 || (s.season ?? 1) > 1) && <div className="tb-row">
        <RankStrip />
        <HuzurPill />
      </div>}
      <HuzurWhy />
      <GoalStrip />
      <div className="tb-stats">
        <button className={`stat cash ${s.cash < 0 ? 'bad' : ''} ${moving ? `flow-${moving}` : ''}`} onClick={() => setTab('kasa')} aria-label="Kasa ve boşta kalan para">
          <span className="res-ico coin" aria-hidden>₺</span>
          <small>Kasa</small>
          <b className={moneyShort(s.cash).length > 8 ? 'long' : ''}>{moneyShort(Math.round(cashShown))}</b>
          {/* ilk iki gün sıradaki senet yeter; bütün haftanın açığı yeni oyuncuyu korkutmasın */}
          {next && free !== s.cash && !(s.day < 3 && (s.season ?? 1) === 1) && <em className={`free ${free < 0 ? 'bad' : ''}`}>{free < 0 ? 'Açık' : 'Boşta'} {moneyShort(Math.abs(free)).replace(/\s*₺/, '')}</em>}
          <CashDelta cash={s.cash} />
        </button>
        <button className={`stat due ${dueIn !== null && dueIn <= 1 ? 'warn' : ''} ${next && s.cash < nextAmt ? 'short' : ''}`} onClick={() => setTab('kasa')} aria-label="Sıradaki borç senedi">
          <span className="res-ico doc" aria-hidden><Ico icon={FileText} size={13} /></span>
          <small>{next ? (dueIn === 0 ? 'Borç bu gece!' : dueIn === 1 ? 'Borç yarın' : `Borç · ${dueIn} gün`) : 'Borç yok'}</small>
          <b className={next && moneyShort(nextAmt).length > 8 ? 'long' : ''}>{next ? moneyShort(nextAmt) : '—'}</b>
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
    <div className="toasts" aria-live="polite" style={{ ['--tb' as string]: `${document.querySelector<HTMLElement>('.topbar')?.offsetHeight ?? 150}px` }}>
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
  const tabs = TABS.filter((t) => tabOpen(s, t.id) || t.id === tab);
  // maç ve karar kalmadıysa tek dokunuşla gün sonu; önemli bir şey varsa önce sorar
  const chk = kapanis.closeCheck(s);
  const closable = chk.block === null;
  const confirm = useGame((x) => x.confirm);
  const dispatch = useGame((x) => x.dispatch);
  const closeDay = () => {
    if (!chk.warn.length) return dispatch({ type: 'CLOSE_DAY' });
    confirm({ title: 'Gün kapansın mı?', text: chk.warn.join(' '), ok: 'Yine de kapat', onOk: () => dispatch({ type: 'CLOSE_DAY' }) });
  };
  return (
    <nav className="bottomnav" style={{ gridTemplateColumns: `repeat(${tabs.length}, 1fr) 1.25fr` }}>
      {tabs.map((t) => (
        <button key={t.id} data-tab={t.id} className={tab === t.id ? 'on' : ''} onClick={() => setTab(t.id)} aria-label={t.label}>
          <span><Ico icon={t.icon} size={21} />{b[t.id] && tab !== t.id && <i className={`badge ${b[t.id]!.kind}`}>{b[t.id]!.n || ''}</i>}</span>
          <small>{t.label}</small>
        </button>
      ))}
      {ff && <p className="ff-note">Hızlı geçiyorsun: kapıya gelen müşteri, telefon ve maç sonu teklifleri seni bulamaz.</p>}
      {closable && !ff ? (
        <button className="endday close pulse" onClick={closeDay} aria-label="Günü kapat">
          <span><Ico icon={MoonStar} size={20} /></span>
          <small>Günü kapat</small>
        </button>
      ) : (
        <button className={`endday ${ff ? 'on' : ''} ${evening ? 'pulse' : ''}`} onClick={() => setFF(!ff)} aria-label={ff ? 'Durdur' : 'Günü bitir'}>
          <span><Ico icon={ff ? Pause : Moon} size={20} /></span>
          <small>{ff ? 'Durdur' : 'Günü bitir'}</small>
        </button>
      )}
    </nav>
  );
}

function Game() {
  useTicker();
  useEffect(startSay, []);
  const s = useS();
  const tab = useGame((x) => x.tab);
  const menu = useGame((x) => x.menu);
  const welcome = useGame((x) => x.welcome);
  const careerOpen = useGame((x) => x.careerOpen);
  const relocateOpen = useGame((x) => x.relocateOpen);
  const cardOpen = useGame((x) => x.cardOpen);
  const lifeOpen = useGame((x) => x.lifeOpen);
  const tezgahOpen = useGame((x) => x.tezgahOpen);
  return (
    <>
      <TopBar />
      <main className={`content is-${tab}`} key={tab}>
        {tab === 'saha' && <SahaView />}
        {tab === 'galeri' && <GaleriView />}
        {tab === 'kasa' && <KasaView />}
        {tab === 'yatirim' && <IslerView />}
        {tab === 'ekip' && <EkipView />}
      </main>
      {tab !== 'saha' && <ActionDock />}
      <BottomNav />
      <Toasts />
      <MomentPop />
      <CoinFlyers />
      {s.negotiation && <NegotiationSheet />}
      {liveOpen(s) ? <LiveMatch /> : s.activeEvent && !s.negotiation && <EventSheet />}
      {s.phase === 'dayEnd' && <DayReportSheet />}
      <AdPlaceholder />
      {s.phase === 'over' && <EndScreen />}
      {menu && <MenuSheet />}
      {welcome && !menu && <WelcomeBack />}
      {careerOpen && <CareerSheet />}
      {relocateOpen && <RelocateSheet />}
      {cardOpen && <KartSheet />}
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
  // taşınınca yeni oyun: ekran baştan kurulur (kasa eski rakamdan akmasın)
  const seed = useGame((x) => x.state?.seed);
  return <div className="phone">{seed !== undefined ? <Game key={seed} /> : <Intro />}</div>;
}
