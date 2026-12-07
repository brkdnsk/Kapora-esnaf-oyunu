import type { Difficulty, GameState } from '../engine';

/** Cihazda tutulan rekorlar: oyuncuyu tekrar getiren küçük hedefler */
export interface Records {
  played: number;
  won: number;
  best: Partial<Record<Difficulty, number>>;
  bestSeason: number;
}
const KEY = 'esnaf-records-v1';
const EMPTY: Records = { played: 0, won: 0, best: {}, bestSeason: 0 };

export function loadRecords(): Records {
  try {
    return { ...EMPTY, ...JSON.parse(localStorage.getItem(KEY) ?? '{}') };
  } catch {
    return { ...EMPTY };
  }
}

/** Oyun bitince çağrılır; yeni rekor kırıldıysa true döner */
export function recordEnd(s: GameState): boolean {
  const r = loadRecords();
  const d = s.difficulty ?? 'normal';
  const net = Math.round(s.outcome?.netWorth ?? 0);
  const won = !!s.outcome?.won;
  const prev = r.best[d];
  const isBest = won && (prev === undefined || net > prev);
  r.played += 1;
  if (won) r.won += 1;
  if (isBest) r.best[d] = net;
  if (won) r.bestSeason = Math.max(r.bestSeason, s.season ?? 1);
  try {
    localStorage.setItem(KEY, JSON.stringify(r));
  } catch {
    /* önemsiz */
  }
  return isBest;
}
