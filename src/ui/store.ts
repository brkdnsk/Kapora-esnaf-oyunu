import { countFF } from './testOzeti';
import { newlyOpened } from './unlocks';
import { create } from 'zustand';
import { career, moneyShort, newGame, relocate, step, upgradeSave, YENI_GOTO, type Action, type Difficulty, type GameState, type LogEntry, type TxCategory, cleanName } from '../engine';
import type { MiniId } from '../engine/systems/mini';
import type { MomentKind } from './shareCard';

import { buzz, sfx } from './sfx';
import { recordDay, recordEnd, recordMove } from './records';
import { TOUR } from './Rehber';
import { demoState } from './demo';
import { awardDefter, loadDefter } from './defterStore';

export interface Moment { id: number; icon: 'sale' | 'protest' | 'rank'; title: string; sub: string; tone: 'good' | 'bad' }

/** Büyük anlar ve sesler: önceki ve sonraki durumu karşılaştırır */
function feel(cur: GameState, next: GameState, a: Action): Moment | null {
  let m: Moment | null = null;
  for (const v of next.gallery.vehicles) {
    if (v.status !== 'satildi' || v.soldFor == null) continue;
    const was = cur.gallery.vehicles.find((x) => x.id === v.id);
    if (was && was.status !== 'satildi') {
      const p = v.soldFor - v.boughtFor;
      m = { id: ++toastSeq, icon: 'sale', title: 'SATILDI!', sub: `${v.title}\n${p >= 0 ? 'Kâr' : 'Zarar'}: ${p >= 0 ? '+' : '−'}${moneyShort(Math.abs(p))}`, tone: p >= 0 ? 'good' : 'bad' };
    }
  }
  if (next.protests > cur.protests) m = { id: ++toastSeq, icon: 'protest', title: 'PROTESTO', sub: next.protests >= 2 ? 'İkinci protesto. İcra kapıda.' : 'Senet protesto edildi. Bir daha olursa icra.', tone: 'bad' };
  const r0 = career.rankIndex(cur), r1 = career.rankIndex(next);
  if (r1 > r0) m = { id: ++toastSeq, icon: 'rank', title: 'RÜTBE ATLADIN', sub: `${career.RANKS[r1].name}\n${career.RANKS[r1].perk}`, tone: 'good' };
  if (m) {
    if (m.icon === 'sale' && m.tone === 'good') sfx.kasa();
    else (m.tone === 'good' ? sfx.win : sfx.bad)();
    buzz(m.tone === 'good' ? 60 : [120, 60, 120]);
    return m;
  }
  if (next.activeEvent && next.activeEvent.uid !== cur.activeEvent?.uid) {
    if (next.activeEvent.defId === 'senet_odenemedi') { sfx.bad(); buzz([80, 40, 80]); } else sfx.card();
    return null;
  }
  if (next.phase === 'over' && cur.phase !== 'over') { (next.outcome?.won ? sfx.win : sfx.bad)(); return null; }
  // akşam maçı başladı: hakem düdüğü (gün hızlı geçerken susar)
  const ffing = a.type === 'END_DAY' || a.type === 'CLOSE_DAY' || (a.type === 'TICK' && !!a.ff);
  if (!ffing && next.pitch.slots.some((x) => x.status === 'oynaniyor' && cur.pitch.slots.find((y) => y.hour === x.hour)?.status !== 'oynaniyor')) sfx.whistle(1);
  const dc = next.cash - cur.cash;
  const passive = a.type === 'TICK' || a.type === 'END_DAY' || a.type === 'CLOSE_DAY';
  if (dc >= (passive ? 2000 : 100)) sfx.coin();
  else if (!passive && dc <= -1000) sfx.spend();
  // telefonla yeni rezervasyon yazıldı
  else if (!ffing && next.pitch.slots.some((x) => x.status === 'rezerve' && cur.pitch.slots.find((y) => y.hour === x.hour)?.status === 'bos')) sfx.ding();
  return null;
}

export interface Toast { id: number; text: string; tone: LogEntry['tone'] }
export interface Ask { title: string; text?: string; ok: string; danger?: boolean; onOk: () => void }
let toastSeq = 0;
const logKey = (e: LogEntry) => `${e.day}|${e.minute}|${e.text}`;
/** prev'den sonra eklenen günlük satırları */
function newLogs(prev: GameState, next: GameState): LogEntry[] {
  const last = prev.log[prev.log.length - 1];
  if (!last) return next.log.slice();
  const k = logKey(last);
  for (let i = next.log.length - 1; i >= 0; i--) if (logKey(next.log[i]) === k) return next.log.slice(i + 1);
  return [];
}

export type Tab = 'saha' | 'galeri' | 'kasa' | 'yatirim' | 'ekip';
/** Saha ekranındaki bölümler: alttaki simgelerden açılır */
export type SahaPanel = 'isler' | 'tesis' | 'lig' | 'kulup' | 'sube';
export interface Coin { id: number; amount: number; from: Tab }
/** Gelir kalemi hangi sekmeden geldi: para o sekmenin düğmesinden kasaya uçar */
const COIN_FROM: Partial<Record<TxCategory, Tab>> = {
  saha: 'saha', kantin: 'saha', arac: 'galeri', isletme: 'yatirim', yan_gelir: 'kasa', alacak: 'kasa', borsa: 'yatirim', altin: 'yatirim',
};
function freshCoins(cur: GameState, next: GameState): Coin[] {
  if (next.day !== cur.day || next.phase !== 'playing') return [];
  const out: Coin[] = [];
  for (const t of next.ledger.tx.slice(cur.ledger.tx.length)) {
    const from = COIN_FROM[t.category];
    if (from && t.amount >= 300) out.push({ id: ++toastSeq, amount: t.amount, from });
  }
  return out.slice(-3);
}
const SAVE_KEY = 'esnaf-save-v1';
const TUT_KEY = 'esnaf-tut-v1';
interface TutSave { tut: string[]; tutHidden: boolean; seenHints: string[] }
function loadTut(): TutSave {
  try {
    return { tut: [], tutHidden: false, seenHints: [], ...JSON.parse(localStorage.getItem(TUT_KEY) ?? '{}') };
  } catch {
    return { tut: [], tutHidden: false, seenHints: [] };
  }
}
/** Dayının turu ve ilk günlerdeki lafları: cihazda bir kez */
const REH_KEY = 'esnaf-rehber-v1';
/** Tur yenilenince eski oyunculara da bir kez gösterilir */
const TOUR_V = 2;
interface RehSave { tourDone: boolean; tourV?: number; tipsOff: boolean; tipsSeen: string[] }
function loadReh(): RehSave {
  try {
    return { tourDone: false, tipsOff: false, tipsSeen: [], ...JSON.parse(localStorage.getItem(REH_KEY) ?? '{}') };
  } catch {
    return { tourDone: false, tipsOff: false, tipsSeen: [] };
  }
}
function saveReh(r: RehSave) {
  try {
    localStorage.setItem(REH_KEY, JSON.stringify(r));
  } catch {
    /* önemsiz */
  }
}
function saveTut(t: TutSave) {
  try {
    localStorage.setItem(TUT_KEY, JSON.stringify(t));
  } catch {
    /* önemsiz */
  }
}

interface Store {
  state: GameState | null;
  tab: Tab;
  /** Yeni bölüm açılan, henüz bakılmamış sekmeler */
  newTabs: Tab[];
  speed: 0 | 1 | 2;
  ff: boolean; // günü hızlı bitir
  toasts: Toast[];
  /** Kaynağından kasaya uçan paralar */
  coins: Coin[];
  dropCoin: (id: number) => void;
  moment: Moment | null;
  /** Rütbe atlayınca tam ekran an */
  rankUp: number | null;
  closeRankUp: () => void;
  dropMoment: () => void;
  /** Dayının turu: kaçıncı adımda (null = kapalı) */
  rehber: number | null;
  rehberNext: () => void;
  rehberSkip: () => void;
  startRehber: () => void;
  tipsOff: boolean;
  tipsSeen: string[];
  tip: string | null;
  setTip: (id: string | null) => void;
  seeTip: (id: string) => void;
  tipsSkip: () => void;
  tut: string[];
  tutHidden: boolean;
  seenHints: string[];
  markTut: (id: string) => void;
  hideTut: () => void;
  seeHint: (id: string) => void;
  dropToast: (id: number) => void;
  /** Oyuncuya kısa bir not göster (ör. pasif butonun nedeni) */
  notify: (text: string, tone?: LogEntry['tone']) => void;
  /** Oyun içi onay paneli */
  ask: Ask | null;
  confirm: (a: Ask) => void;
  closeAsk: () => void;
  menu: boolean;
  careerOpen: boolean;
  tezgahOpen: boolean;
  setTezgah: (v: boolean) => void;
  /** Açık futbol mini oyunu */
  miniOpen: MiniId | null;
  setMini: (v: MiniId | null) => void;
  setCareer: (v: boolean) => void;
  lifeOpen: boolean;
  setLife: (v: boolean) => void;
  /** Biten oyun yeni rekor mu */
  newRecord: boolean;
  setMenu: (v: boolean) => void;
  /** Saha'da sahnenin üstünde açık olan bölüm (null: yalnızca saha görünür) */
  panel: SahaPanel | null;
  openHub: (t: SahaPanel) => void;
  closeHub: () => void;
  dolapReq: number;
  openDolap: () => void;
  dispatch: (a: Action) => void;
  newGame: (d?: Difficulty, partner?: string, endless?: boolean, name?: string) => void;
  /** Taşınma ekranı açık mı */
  relocateOpen: boolean;
  /** Paylaşım kartı açık mı: anın türü ya da true (en yenisi) */
  cardOpen: MomentKind | true | null;
  setCard: (v: MomentKind | true | null) => void;
  setRelocate: (v: boolean) => void;
  /** Tesisi sat, yeni semtte baştan kur */
  relocate: (capital: boolean) => void;
  loadSave: () => boolean;
  /** Kayıt kodundan gelen oyunu yükle */
  loadState: (s: GameState) => void;
  /** Uzun aradan sonra dönüşte özet */
  welcome: boolean;
  closeWelcome: () => void;
  /** Son biten oyunun deftere yazdığı puan */
  defterGain: number;
  startDemo: () => void;
  hasSave: () => boolean;
  /** Kayıtlı oyun bitmiş mi, kazanılmış mı */
  saveInfo: () => { over: boolean; won: boolean } | null;
  quit: () => void;
  setTab: (t: Tab) => void;
  setSpeed: (s: 0 | 1 | 2) => void;
  setFF: (v: boolean) => void;
}

function save(s: GameState | null) {
  try {
    if (s) { localStorage.setItem(SAVE_KEY, JSON.stringify(s)); localStorage.setItem('esnaf-saved-at', String(Date.now())); }
    else localStorage.removeItem(SAVE_KEY);
  } catch {
    /* kayıt yapılamazsa oyun yine çalışır */
  }
}

/** Kayıtlı oyuna bakar ama başlatmaz: açılış ekranı oyuncunun kendi sahasını gösterir */
export function peekSave(): GameState | null {
  try {
    const s = JSON.parse(localStorage.getItem(SAVE_KEY) ?? 'null') as GameState | null;
    return s?.version === 3 ? upgradeSave(s) : null;
  } catch {
    return null;
  }
}

export const useGame = create<Store>((set, get) => ({
  state: null,
  tab: 'saha',
  newTabs: [],
  speed: 1,
  ff: false,
  toasts: [],
  coins: [],
  dropCoin: (id) => set({ coins: get().coins.filter((c) => c.id !== id) }),
  moment: null,
  rankUp: null,
  closeRankUp: () => set({ rankUp: null }),
  dropMoment: () => set({ moment: null }),
  ...loadTut(),
  rehber: null,
  tipsOff: loadReh().tipsOff,
  tipsSeen: loadReh().tipsSeen,
  tip: null,
  rehberNext: () => {
    const r = get().rehber;
    if (r === null) return;
    if (r + 1 >= TOUR.length) get().rehberSkip();
    else set({ rehber: r + 1 });
  },
  rehberSkip: () => {
    // turda saat durur; bitince (ya da geçilince) oyun hep akarak başlar
    set({ rehber: null, speed: 1 });
    saveReh({ ...loadReh(), tourDone: true, tourV: TOUR_V });
  },
  startRehber: () => set({ rehber: 0, speed: 0, menu: false, tab: 'saha' }),
  setTip: (tip) => set({ tip }),
  seeTip: (id) => {
    const tipsSeen = [...get().tipsSeen, id];
    set({ tipsSeen, tip: null });
    saveReh({ ...loadReh(), tipsSeen });
  },
  tipsSkip: () => {
    set({ tipsOff: true, tip: null });
    saveReh({ ...loadReh(), tipsOff: true });
  },
  markTut: (id) => {
    if (get().tut.includes(id)) return;
    const tut = [...get().tut, id];
    set({ tut });
    saveTut({ tut, tutHidden: get().tutHidden, seenHints: get().seenHints });
  },
  hideTut: () => {
    set({ tutHidden: true });
    saveTut({ tut: get().tut, tutHidden: true, seenHints: get().seenHints });
  },
  seeHint: (id) => {
    if (get().seenHints.includes(id)) return;
    const seenHints = [...get().seenHints, id];
    set({ seenHints });
    saveTut({ tut: get().tut, tutHidden: get().tutHidden, seenHints });
  },
  dropToast: (id) => set({ toasts: get().toasts.filter((t) => t.id !== id) }),
  notify: (text, tone = 'warn') => {
    if (get().toasts.some((t) => t.text === text)) return;
    set({ toasts: [...get().toasts, { id: ++toastSeq, text, tone }].slice(-5) });
  },
  ask: null,
  confirm: (a) => set({ ask: a }),
  closeAsk: () => set({ ask: null }),
  menu: false,
  careerOpen: false,
  lifeOpen: false,
  setLife: (lifeOpen) => set({ lifeOpen, ff: lifeOpen ? false : get().ff }),
  tezgahOpen: false,
  setTezgah: (tezgahOpen) => set({ tezgahOpen, ff: tezgahOpen ? false : get().ff }),
  miniOpen: null,
  setMini: (miniOpen) => set({ miniOpen, ff: miniOpen ? false : get().ff }),
  setCareer: (careerOpen) => set({ careerOpen, ff: careerOpen ? false : get().ff }),
  newRecord: false,
  defterGain: 0,
  setMenu: (menu) => set({ menu, ff: menu ? false : get().ff }),
  panel: null,
  openHub: (panel) => set({ panel }),
  closeHub: () => set({ panel: null }),
  dolapReq: 0,
  openDolap: () => set({ dolapReq: get().dolapReq + 1 }),
  dispatch: (a) => {
    const cur = get().state;
    if (!cur) return;
    const next = step(cur, a);
    if (next === cur) return;
    // oyuncunun yaptığı her şeyin sonucu ekranda görünsün; zaman akarken yalnızca kötü haberler
    const fresh = newLogs(cur, next).filter((e) => (a.type === 'TICK' || a.type === 'END_DAY' || a.type === 'CLOSE_DAY' ? e.tone === 'bad' || /^(Günün|Rütbe)/.test(e.text) : true));
    // kart seçimi hiçbir şey yazmadıysa en azından ne değiştiğini göster
    if (a.type === 'RESOLVE' && !fresh.length) {
      const parts: string[] = [];
      const dc = next.cash - cur.cash, dt = Math.round(next.trust - cur.trust), ds = Math.round(next.satisfaction - cur.satisfaction);
      if (dc) parts.push(`Kasa ${dc > 0 ? '+' : '−'}${moneyShort(Math.abs(dc))}`);
      if (dt) parts.push(`Güven ${dt > 0 ? '+' : ''}${dt}`);
      if (ds) parts.push(`Memnuniyet ${ds > 0 ? '+' : ''}${ds}`);
      if (parts.length) fresh.push({ day: next.day, minute: next.minute, text: parts.join(' · '), tone: dc < 0 || dt < 0 || ds < 0 ? 'warn' : 'good' });
    }
    // kademeli açılış: yeni bölüm açıldıysa duyur, sekmeye rozet koy
    const opened = newlyOpened(cur, next);
    for (const u of opened) fresh.push({ day: next.day, minute: next.minute, text: `Yeni açıldı: ${u.label}. ${u.text}`, tone: 'good' });
    if (opened.length) set({ newTabs: [...new Set([...get().newTabs, ...opened.map((u) => u.tab).filter((t) => t !== get().tab)])] });
    const toasts = fresh.length && next.phase === 'playing'
      ? [...get().toasts, ...fresh.map((e) => ({ id: ++toastSeq, text: e.text, tone: e.tone }))].slice(-5)
      : get().toasts;
    const moment = feel(cur, next, a) ?? get().moment;
    const r1 = career.rankIndex(next);
    const rankUp = r1 > career.rankIndex(cur) ? r1 : get().rankUp;
    const coins = get().ff ? get().coins : [...get().coins, ...freshCoins(cur, next)].slice(-6);
    set({ state: next, ff: next.phase === 'playing' && rankUp === null ? get().ff : false, toasts, moment: moment?.icon === 'rank' ? get().moment : moment, rankUp, coins });
    if (next.phase === 'over' && cur.phase !== 'over') set({ newRecord: recordEnd(next), defterGain: awardDefter(next) });
    if (next.phase === 'dayEnd' && cur.phase !== 'dayEnd') recordDay(next);
    // bölüm tamamlanınca Usta defterine puan da o gece yazılır
    if ((next.chapter ?? 0) > (cur.chapter ?? 0) && cur.chapter) awardDefter(next);
    if (a.type === 'MAINTAIN' || a.type === 'SET_PRICE' || a.type === 'UPGRADE') get().markTut('saha');
    if (a.type === 'RESOLVE') get().seeHint(cur.activeEvent?.defId ?? '');
    if (a.type === 'RESOLVE' && a.choice === 1 && cur.activeEvent?.defId === 'bolum_tamam') set({ relocateOpen: true, ff: false });
    const go = a.type === 'RESOLVE' && a.choice === 0 ? YENI_GOTO[cur.activeEvent?.defId ?? ''] : undefined;
    if (go) {
      get().setTab(go.tab);
      if (go.hub) get().openHub(go.hub);
      if (go.dolap) get().openDolap();
    }
    if (a.type === 'NEG_CLOSE' || a.type === 'NEG_LEAVE') get().seeHint('arac_alicisi');
    save(next);
  },
  newGame: (d, partner, endless, name) => {
    const s = newGame(undefined, d ?? get().state?.difficulty ?? 'normal', partner?.trim() || 'Elif', loadDefter().owned, !!endless);
    const nm = cleanName(name ?? '').trim();
    if (nm.length >= 2) s.sahaAdi = nm;
    const reh = loadReh();
    // ilk oyunda dayı turu; sonraki oyunlarda ilk günlerin lafları yeniden başlar (kapatılmadıysa)
    set({ state: s, tab: 'saha', panel: null, speed: 1, ff: false, toasts: [], tut: [], tutHidden: false, rehber: reh.tourDone && reh.tourV === TOUR_V ? null : 0, tipsSeen: [], tip: null });
    if (get().rehber !== null) set({ speed: 0 });
    saveReh({ ...reh, tipsSeen: [] });
    saveTut({ tut: [], tutHidden: false, seenHints: get().seenHints });
    save(s);
  },
  cardOpen: null,
  setCard: (cardOpen) => set({ cardOpen, ff: cardOpen ? false : get().ff }),
  relocateOpen: false,
  setRelocate: (relocateOpen) => set({ relocateOpen, ff: relocateOpen ? false : get().ff }),
  relocate: (capital) => {
    const cur = get().state;
    if (!cur) return;
    const s = relocate(cur, capital, loadDefter().owned);
    recordMove(cur, s);
    set({ state: s, tab: 'saha', panel: null, speed: 1, ff: false, toasts: [], coins: [], relocateOpen: false, careerOpen: false, menu: false, moment: null, rankUp: null, welcome: false, tutHidden: true });
    save(s);
  },
  startDemo: () => {
    const s = demoState();
    set({ state: s, tab: 'saha', panel: null, speed: 1, ff: false, toasts: [], tutHidden: true });
    save(s);
  },
  hasSave: () => {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      return !!raw && JSON.parse(raw).version === 3;
    } catch {
      return false;
    }
  },
  saveInfo: () => {
    try {
      const s = JSON.parse(localStorage.getItem(SAVE_KEY) ?? 'null') as GameState | null;
      if (!s || s.version !== 3) return null;
      return { over: s.phase === 'over', won: !!s.outcome?.won };
    } catch {
      return null;
    }
  },
  loadSave: () => {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (!raw) return false;
      const s = JSON.parse(raw) as GameState;
      if (s.version !== 3) return false;
      upgradeSave(s);
      const at = Number(localStorage.getItem('esnaf-saved-at') ?? 0);
      set({ state: s, ff: false, welcome: s.phase === 'playing' && at > 0 && Date.now() - at > 20 * 60 * 1000 });
      return true;
    } catch {
      return false;
    }
  },
  loadState: (s) => {
    upgradeSave(s);
    set({ state: s, tab: 'saha', panel: null, ff: false, menu: false, welcome: true });
    save(s);
  },
  welcome: false,
  closeWelcome: () => set({ welcome: false }),
  quit: () => set({ state: null, panel: null, ff: false, menu: false, ask: null, careerOpen: false, relocateOpen: false, cardOpen: null, lifeOpen: false, tezgahOpen: false, miniOpen: null, rankUp: null }),
  setTab: (tab) => {
    set({ tab, panel: null, newTabs: get().newTabs.filter((t) => t !== tab) });
    if (tab === 'kasa' || tab === 'ekip' || tab === 'galeri') get().markTut(tab);
  },
  setSpeed: (speed) => set({ speed }),
  setFF: (ff) => { if (ff) countFF(); set({ ff }); },
}));

export const useS = () => useGame((x) => x.state!);

// geliştirme sırasında tarayıcı konsolundan duruma erişim
if (import.meta.env.DEV) (window as unknown as { __game: typeof useGame }).__game = useGame;
