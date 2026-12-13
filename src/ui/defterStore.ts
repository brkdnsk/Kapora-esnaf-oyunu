import { defter, type GameState } from '../engine';

/** Usta defteri cihazda saklanır: puan, alınan avantajlar ve hangi oyundan ne kadar puan verildiği */
export interface Defter { points: number; owned: string[]; given: Record<string, number> }
const KEY = 'esnaf-defter-v1';
const EMPTY: Defter = { points: 0, owned: [], given: {} };

export function loadDefter(): Defter {
  try {
    return { ...EMPTY, ...JSON.parse(localStorage.getItem(KEY) ?? '{}') };
  } catch {
    return { ...EMPTY, given: {} };
  }
}
function saveDefter(d: Defter) {
  try {
    localStorage.setItem(KEY, JSON.stringify(d));
  } catch {
    /* önemsiz */
  }
}

/** Oyun bitince: bu oyunun kazandırdığı yeni puanı deftere yazar, yazılan miktarı döner */
export function awardDefter(s: GameState): number {
  const d = loadDefter();
  const key = String(s.seed);
  const total = defter.earnedPoints(s);
  const add = Math.max(0, total - (d.given[key] ?? 0));
  if (!add) return 0;
  d.points += add;
  d.given[key] = total;
  // eski oyunların kaydı şişmesin
  const keys = Object.keys(d.given);
  if (keys.length > 40) for (const k of keys.slice(0, keys.length - 40)) delete d.given[k];
  saveDefter(d);
  return add;
}

export function buyPerk(id: string): boolean {
  const d = loadDefter();
  const p = defter.perkOf(id);
  if (!p || d.owned.includes(id) || d.points < p.cost) return false;
  d.points -= p.cost;
  d.owned.push(id);
  saveDefter(d);
  return true;
}
