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

interface Store {
  state: GameState | null;
  tab: Tab;
  speed: 0 | 1 | 2;
  ff: boolean; // günü hızlı bitir
  toasts: Toast[];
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
    save(next);
  },
  newGame: (d) => {
    const s = newGame(undefined, d ?? get().state?.difficulty ?? 'normal');
    set({ state: s, tab: 'saha', speed: 1, ff: false, toasts: [] });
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
  setTab: (tab) => set({ tab }),
  setSpeed: (speed) => set({ speed }),
  setFF: (ff) => set({ ff }),
}));

export const useS = () => useGame((x) => x.state!);
