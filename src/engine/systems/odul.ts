/**
 * Ödüllü reklam: tamamen isteğe bağlı. Gün sonu raporunda "reklam izle, bonus al".
 * Bonus günün saha + kantin gelirinin bir kısmı; günde bir kez, alt ve üst sınırlı.
 * Motor reklamı bilmez: arayüz reklam bitince AD_BONUS gönderir. RNG kullanmaz.
 */
import { addCash, log } from '../helpers';
import type { GameState } from '../types';
import { money } from '../format';

export const AD_SHARE = 0.25, AD_MIN = 300, AD_MAX = 3000;

/** Bu raporun bonusu; alınamıyorsa 0 */
export function adBonusAmount(s: GameState): number {
  const r = s.report;
  if (!r || r.adBonus) return 0;
  const base = (r.income.saha ?? 0) + (r.income.kantin ?? 0);
  return Math.round(Math.min(AD_MAX, Math.max(AD_MIN, base * AD_SHARE)) / 10) * 10;
}

export function canAdBonus(s: GameState): string | null {
  if (!s.report) return 'Gün sonu raporu yok';
  if (s.report.adBonus) return 'Bugünün bonusu alındı';
  return null;
}

export function claimAdBonus(s: GameState): boolean {
  if (canAdBonus(s)) return false;
  const amount = adBonusAmount(s);
  s.report = { ...s.report!, adBonus: amount };
  addCash(s, amount, 'yan_gelir', 'Gün sonu bonusu');
  log(s, `Gün sonu bonusu: ${money(amount)} kasaya girdi.`, 'good');
  return true;
}
