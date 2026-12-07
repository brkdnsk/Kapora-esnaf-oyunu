import { create } from 'zustand';
import { moneyShort, newGame, step, type Action, type Difficulty, type GameState, type LogEntry } from '../engine';

export interface Toast { id: number; text: string; tone: LogEntry['tone'] }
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
  speed: 0 | 1 | 2;
  ff: boolean; // günü hızlı bitir
  toasts: Toast[];
  tut: string[];
  tutHidden: boolean;
  seenHints: string[];
  markTut: (id: string) => void;
  hideTut: () => void;
  seeHint: (id: string) => void;
  dropToast: (id: number) => void;
  dispatch: (a: Action) => void;
  newGame: (d?: Difficulty) => void;
  loadSave: () => boolean;
  hasSave: () => boolean;
  quit: () => void;
  setTab: (t: Tab) => void;
  setSpeed: (s: 0 | 1 | 2) => void;
  setFF: (v: boolean) => void;
}

function save(s: GameState | null) {
  try {
    if (s) localStorage.setItem(SAVE_KEY, JSON.stringify(s));
    else localStorage.removeItem(SAVE_KEY);
  } catch {
    /* kayıt yapılamazsa oyun yine çalışır */
  }
}

export const useGame = create<Store>((set, get) => ({
  state: null,
  tab: 'saha',
  speed: 1,
  ff: false,
  toasts: [],
  ...loadTut(),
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
  dispatch: (a) => {
    const cur = get().state;
    if (!cur) return;
    const next = step(cur, a);
    if (next === cur) return;
    // oyuncunun yaptığı her şeyin sonucu ekranda görünsün; zaman akarken yalnızca kötü haberler
    const fresh = newLogs(cur, next).filter((e) => (a.type === 'TICK' || a.type === 'END_DAY' ? e.tone === 'bad' : true));
    // kart seçimi hiçbir şey yazmadıysa en azından ne değiştiğini göster
    if (a.type === 'RESOLVE' && !fresh.length) {
      const parts: string[] = [];
      const dc = next.cash - cur.cash, dt = Math.round(next.trust - cur.trust), ds = Math.round(next.satisfaction - cur.satisfaction);
      if (dc) parts.push(`Kasa ${dc > 0 ? '+' : '−'}${moneyShort(Math.abs(dc))}`);
      if (dt) parts.push(`Güven ${dt > 0 ? '+' : ''}${dt}`);
      if (ds) parts.push(`Memnuniyet ${ds > 0 ? '+' : ''}${ds}`);
      if (parts.length) fresh.push({ day: next.day, minute: next.minute, text: parts.join(' · '), tone: dc < 0 || dt < 0 || ds < 0 ? 'warn' : 'good' });
    }
    const toasts = fresh.length && next.phase === 'playing'
      ? [...get().toasts, ...fresh.map((e) => ({ id: ++toastSeq, text: e.text, tone: e.tone }))].slice(-3)
      : get().toasts;
    set({ state: next, ff: next.phase === 'playing' ? get().ff : false, toasts });
    if (a.type === 'MAINTAIN' || a.type === 'SET_PRICE' || a.type === 'UPGRADE') get().markTut('saha');
    if (a.type === 'RESOLVE') get().seeHint(cur.activeEvent?.defId ?? '');
    if (a.type === 'NEG_CLOSE' || a.type === 'NEG_LEAVE') get().seeHint('arac_alicisi');
    save(next);
  },
  newGame: (d) => {
    const s = newGame(undefined, d ?? get().state?.difficulty ?? 'normal');
    set({ state: s, tab: 'saha', speed: 1, ff: false, toasts: [], tut: [], tutHidden: false });
    saveTut({ tut: [], tutHidden: false, seenHints: get().seenHints });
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
  loadSave: () => {
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (!raw) return false;
      const s = JSON.parse(raw) as GameState;
      if (s.version !== 3) return false;
      set({ state: s, ff: false });
      return true;
    } catch {
      return false;
    }
  },
  quit: () => set({ state: null, ff: false }),
  setTab: (tab) => {
    set({ tab });
    if (tab === 'kasa' || tab === 'ekip' || tab === 'galeri') get().markTut(tab);
  },
  setSpeed: (speed) => set({ speed }),
  setFF: (ff) => set({ ff }),
}));

export const useS = () => useGame((x) => x.state!);
