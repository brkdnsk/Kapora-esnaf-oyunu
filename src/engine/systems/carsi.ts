/**
 * Çarşı sıralaması: mahallenin diğer esnafı da büyüyor. Rakiplerin net durumu tohumdan
 * hesaplanır (RNG akışını bozmaz); her pazar gecesi sıralama açıklanır.
 */
import { money } from '../format';
import { adjTrust, log, weekday } from '../helpers';
import type { GameState } from '../types';
import { netWorth } from './finance';

export interface Rival { name: string; trade: string; start: number; growth: number }
const RIVALS: Rival[] = [
  { name: 'Kasap Hayri', trade: 'Kasap', start: 30000, growth: 2400 },
  { name: 'Berber Nusret', trade: 'Berber', start: 10000, growth: 1100 },
  { name: 'Bakkal Şükrü', trade: 'Bakkal', start: 20000, growth: 1700 },
  { name: 'Galerici Cevdet', trade: 'Oto pazarı', start: 60000, growth: 3300 },
  { name: 'Kuyumcu Hilmi', trade: 'Kuyumcu', start: 100000, growth: 4000 },
];

const hash = (n: number) => {
  let x = n | 0;
  x = Math.imul(x ^ (x >>> 16), 0x45d9f3b);
  x = Math.imul(x ^ (x >>> 16), 0x45d9f3b);
  return ((x ^ (x >>> 16)) >>> 0) / 4294967296;
};

/** Rakibin o günkü net durumu: büyüme + sezonla hızlanma + biraz dalga */
export function rivalNet(s: GameState, i: number, day = s.day) {
  const r = RIVALS[i];
  const g = r.growth * (0.85 + hash(s.seed + i * 977) * 0.3);
  const wave = Math.sin(day * 0.7 + i) * r.growth * 1.5 + (hash(s.seed * 31 + day * 7 + i) - 0.5) * r.growth * 2;
  return Math.round(r.start + g * day + wave);
}

export function ranking(s: GameState) {
  const rows = RIVALS.map((r, i) => ({ name: r.name, trade: r.trade, net: rivalNet(s, i), me: false }));
  rows.push({ name: 'Sen', trade: 'Galeri & halı saha', net: Math.round(netWorth(s)), me: true });
  return rows.sort((a, b) => b.net - a.net);
}
export const myRank = (s: GameState) => ranking(s).findIndex((r) => r.me) + 1;

/** Pazar gecesi: haftanın sıralaması */
export function carsiWeekly(s: GameState) {
  if (weekday(s.day) !== 6) return;
  const rows = ranking(s);
  const pos = rows.findIndex((r) => r.me) + 1;
  const prev = s.carsiRank;
  s.carsiRank = pos;
  if (pos === 1) {
    adjTrust(s, 3);
    log(s, `Çarşı sıralaması: bu hafta birincisin! Esnaf önünde şapka çıkarıyor (+3 güven).`, 'good');
  } else {
    const above = rows[pos - 2];
    const move = prev ? (pos < prev ? ` (geçen hafta ${prev}.)` : pos > prev ? ` (geçen hafta ${prev}., geriledin)` : '') : '';
    log(s, `Çarşı sıralaması: ${pos}. sıradasın${move}. Bir üstündeki ${above.name}, arada ${money(above.net - rows[pos - 1].net)} var.`, pos <= 3 ? 'good' : 'info');
  }
}
