import type { Difficulty, GameState } from '../engine';

/** Cihazda tutulan rekorlar: oyuncuyu tekrar getiren küçük hedefler */
export interface Records {
  played: number;
  won: number;
  best: Partial<Record<Difficulty, number>>;
  bestSeason: number;
  /** En uzun dayanılan gün ve en iyi bölüm (oyun 30. günde bitmez) */
  bestDays: number;
  bestChapter: number;
}
const KEY = 'esnaf-records-v1';
const EMPTY: Records = { played: 0, won: 0, best: {}, bestSeason: 0, bestDays: 0, bestChapter: 0 };

export function loadRecords(): Records {
  try {
    return { ...EMPTY, ...JSON.parse(localStorage.getItem(KEY) ?? '{}') };
  } catch {
    return { ...EMPTY };
  }
}

function saveRecords(r: Records) {
  try {
    localStorage.setItem(KEY, JSON.stringify(r));
  } catch {
    /* önemsiz */
  }
}

/** Her gece: en uzun gün, en iyi bölüm ve en yüksek net (oyun bitmeden de rekor yazılır) */
export function recordDay(s: GameState) {
  const r = loadRecords();
  const d = s.difficulty ?? 'normal';
  const ch = s.chapter ?? s.season ?? 1;
  const net = Math.round(s.report?.endNet ?? 0);
  let dirty = false;
  if (s.day > r.bestDays) { r.bestDays = s.day; dirty = true; }
  if (ch > r.bestChapter) { r.bestChapter = ch; dirty = true; }
  if (ch > 1 && (r.best[d] === undefined || net > r.best[d]!)) { r.best[d] = net; dirty = true; }
  if (dirty) saveRecords(r);
}

/** Oyun bitince (batınca) çağrılır; en uzun gün rekoru kırıldıysa true döner */
export function recordEnd(s: GameState): boolean {
  const r = loadRecords();
  const prevDays = r.bestDays;
  r.played += 1;
  if ((s.chapter ?? 1) > 1 || s.outcome?.won) r.won += 1;
  r.bestDays = Math.max(r.bestDays, s.day);
  r.bestChapter = Math.max(r.bestChapter, s.chapter ?? s.season ?? 1);
  saveRecords(r);
  return s.day > prevDays && prevDays > 0;
}
