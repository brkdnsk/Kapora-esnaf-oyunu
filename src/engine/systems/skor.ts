/**
 * Kiralık maçların skoru. Oyunun zar akışına dokunmaz: aynı gün, saat ve takım hep aynı maçı verir.
 * Sahnedeki tabela, goller ve gece raporundaki maç özeti buradan okur.
 */
import type { GameState, PitchSlot } from '../types';

export interface Gol { min: number; side: 0 | 1 }
export interface MacSkor { goals: Gol[]; a: number; b: number; star: string; starGoals: number; kavga: boolean }

/** Halı saha maçı 60 dakika */
export const MAC_DK = 60;
const ADLAR = ['Kaleci Ali', 'Uzun Murat', 'Forvet Can', 'Yedek Emre', 'Kemal Abi', 'Sol açık Barış', 'Libero Sinan', 'Küçük Okan', 'Hakan Hoca', 'Rüzgâr Tolga'];

function seedOf(s: GameState, slot: Pick<PitchSlot, 'hour' | 'teamName'>) {
  let h = (s.seed ^ (s.day * 2654435761) ^ (slot.hour * 40503)) >>> 0;
  for (let i = 0; i < slot.teamName.length; i++) h = Math.imul(h ^ slot.teamName.charCodeAt(i), 16777619) >>> 0;
  return h || 1;
}
/** Küçük, durumsuz sayı üreteci (mulberry32) */
function gen(seed: number) {
  let t = seed;
  return () => {
    t = (t + 0x6d2b79f5) >>> 0;
    let r = Math.imul(t ^ (t >>> 15), 1 | t);
    r ^= r + Math.imul(r ^ (r >>> 7), 61 | r);
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

export function macSkor(s: GameState, slot: Pick<PitchSlot, 'hour' | 'teamName'>): MacSkor {
  const r = gen(seedOf(s, slot));
  // halı sahada gol bol: 3–11 arası, ortası 6–7
  const n = 3 + Math.floor(r() * 4) + Math.floor(r() * 5);
  const goals: Gol[] = [];
  for (let i = 0; i < n; i++) goals.push({ min: 2 + Math.floor(r() * (MAC_DK - 4)), side: r() < 0.5 ? 0 : 1 });
  goals.sort((x, y) => x.min - y.min);
  const a = goals.filter((g) => g.side === 0).length;
  const star = ADLAR[Math.floor(r() * ADLAR.length)];
  const starGoals = Math.min(Math.max(a, n - a), 2 + Math.floor(r() * 3));
  return { goals, a, b: n - a, star, starGoals, kavga: r() < 0.08 };
}

/** Maçın şu anki skoru (dakika: maçın başından beri geçen) */
export function skorAt(m: MacSkor, dk: number) {
  let a = 0, b = 0;
  for (const g of m.goals) if (g.min <= dk) g.side ? b++ : a++;
  return { a, b, n: a + b };
}
