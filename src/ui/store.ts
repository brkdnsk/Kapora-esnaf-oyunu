import { create } from 'zustand';
import { newGame, step, type Action, type Difficulty, type GameState } from '../engine';

export type Tab = 'saha' | 'galeri' | 'kasa' | 'yatirim' | 'ekip';
const SAVE_KEY = 'esnaf-save-v1';

interface Store {
  state: GameState | null;
  tab: Tab;
  speed: 0 | 1 | 2;
  ff: boolean; // günü hızlı bitir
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
  dispatch: (a) => {
    const cur = get().state;
    if (!cur) return;
    const next = step(cur, a);
    if (next === cur) return;
    set({ state: next, ff: next.phase === 'playing' ? get().ff : false });
    save(next);
  },
  newGame: (d) => {
    const s = newGame(undefined, d ?? get().state?.difficulty ?? 'normal');
    set({ state: s, tab: 'saha', speed: 1, ff: false });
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
