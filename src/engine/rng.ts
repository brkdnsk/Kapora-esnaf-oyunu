import type { GameState } from './types';

// mulberry32 — durum GameState içinde tutulur, böylece oyun tamamen tekrarlanabilir.
export function rand(s: GameState): number {
  s.rng = (s.rng + 0x6d2b79f5) | 0;
  let t = s.rng;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
export const chance = (s: GameState, p: number) => rand(s) < p;
export const randRange = (s: GameState, a: number, b: number) => a + rand(s) * (b - a);
export const randInt = (s: GameState, a: number, b: number) => Math.floor(randRange(s, a, b + 1));
export const pick = <T>(s: GameState, arr: readonly T[]): T => arr[Math.floor(rand(s) * arr.length)];
export function gauss(s: GameState): number {
  const u = Math.max(1e-9, rand(s));
  const v = rand(s);
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
}
export function weightedPick<T>(s: GameState, items: T[], weight: (t: T) => number): T | null {
  const total = items.reduce((a, t) => a + weight(t), 0);
  if (total <= 0) return null;
  let r = rand(s) * total;
  for (const t of items) {
    r -= weight(t);
    if (r <= 0) return t;
  }
  return items[items.length - 1];
}
