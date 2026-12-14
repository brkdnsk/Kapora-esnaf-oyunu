/**
 * Saha arsası: kirada mı oturursun, arsayı mı alırsın? Yarı hisse kirayı yarıya, tam hisse sıfıra indirir.
 * Arsa değeri tohumdan hesaplanan bir endeksle dalgalanır ve yavaşça değer kazanır; net duruma eklenir.
 */
import { BAL } from '../constants';
import { money, round } from '../format';
import { addCash, adjTrust, log } from '../helpers';
import type { GameState } from '../types';

export const BASE_PRICE = BAL.rent * 300;
export const SELL_CUT = 0.04;

const hash = (n: number) => {
  let x = n | 0;
  x = Math.imul(x ^ (x >>> 16), 0x45d9f3b);
  x = Math.imul(x ^ (x >>> 16), 0x45d9f3b);
  return ((x ^ (x >>> 16)) >>> 0) / 4294967296;
};

/** Arsa endeksi: günde ~%0,08 değer kazanır, ±%8 dalgalanır */
export function landIndex(s: GameState, day = s.day) {
  const ph = hash(s.seed * 17 + 3) * 6.28;
  return (1 + 0.0008 * day) * (1 + 0.06 * Math.sin(day / 23 + ph) + 0.02 * Math.sin(day / 5.3 + ph * 2));
}
export const share = (s: GameState) => s.arsa?.share ?? 0;
/** Arsanın tamamının bugünkü değeri */
export const fullPrice = (s: GameState) => round(BASE_PRICE * landIndex(s), 1000);
/** Bir sonraki adımın (yarı hisse) fiyatı */
export const stepPrice = (s: GameState) => round(fullPrice(s) / 2, 1000);
/** Sahip olunan kısmın değeri (net durum) */
export const value = (s: GameState) => fullPrice(s) * share(s);
/** Kira çarpanı */
export const rentMul = (s: GameState) => 1 - share(s);

export function canBuy(s: GameState): string | null {
  if (share(s) >= 1) return 'Arsa zaten senin';
  if (s.day < 10) return 'Arsa sahibi 10. günden önce konuşmaz';
  if (s.cash < stepPrice(s)) return 'Kasada yeterli para yok';
  return null;
}
export function buy(s: GameState) {
  const p = stepPrice(s);
  addCash(s, -p, 'yatirim_tesis', share(s) ? 'Arsanın kalan yarısı' : 'Arsanın yarı hissesi');
  s.arsa = { share: share(s) + 0.5, paid: (s.arsa?.paid ?? 0) + p };
  adjTrust(s, 3);
  log(s, share(s) >= 1 ? 'Tapu senin! Artık kira yok; arsa da değer kazanıyor.' : `Arsanın yarısını aldın (${money(p)}). Kira yarıya indi.`, 'good');
}
export function canSell(s: GameState): string | null {
  return share(s) > 0 ? null : 'Satacak hissen yok';
}
export const sellPrice = (s: GameState) => round(stepPrice(s) * (1 - SELL_CUT), 1000);
export function sell(s: GameState) {
  const p = sellPrice(s);
  addCash(s, p, 'yatirim_tesis', 'Arsa hissesi satıldı');
  s.arsa = { share: share(s) - 0.5, paid: Math.max(0, (s.arsa?.paid ?? 0) - p) };
  log(s, `Arsanın yarı hissesini ${money(p)} sattın. Kira ${share(s) ? 'yarı' : 'tam'} ödenecek.`, 'info');
}
