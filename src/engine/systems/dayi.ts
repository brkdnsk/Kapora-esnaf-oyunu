import { money, round } from '../format';
import { addCash, log } from '../helpers';
import type { GameState, Note } from '../types';
import { addNote, openNotes } from './finance';

/**
 * Dayının kasası: borsa ve altının yerine tek, esnafça finans kararı.
 * - Borç: dayıdan kısa vadeli, faizi düşük ama bir seferde bir tane.
 * - Emanet: boştaki parayı dayıya bırak, bir hafta sonra biraz fazlasıyla geri al.
 *   Emanet alacak senedi olur; sıkışınca sarrafa kırdırılabilir.
 */
export const DAYI = 'Dayın';
export const LOAN_DAYS = 10;
export const LOAN_RATE = 0.12;
export const DEPOSIT_DAYS = 7;
export const DEPOSIT_RATE = 0.05;
export const MAX_DEPOSITS = 2;

const sn = (s: GameState) => s.season ?? 1;
export const loanAmount = (s: GameState) => 30000 * sn(s);
export const depositAmounts = (s: GameState) => [20000, 50000].map((x) => x * sn(s));

export const isDayi = (n: Note) => n.counterparty === DAYI;
export const openLoan = (s: GameState) => openNotes(s, 'borc').find(isDayi);
export const openDeposits = (s: GameState) => openNotes(s, 'alacak').filter(isDayi);

export function canBorrow(s: GameState): string | null {
  if (openLoan(s)) return 'Önce dayının borcunu kapat';
  if (s.protests >= 1) return 'Protestolu senedin var; dayın "önce onu temizle" diyor';
  return null;
}
export function borrow(s: GameState) {
  const a = loanAmount(s);
  addCash(s, a, 'borc_alim', 'Dayıdan borç');
  addNote(s, { direction: 'borc', amount: round(a * (1 + LOAN_RATE), 500), dueDay: s.day + LOAN_DAYS, counterparty: DAYI, reason: 'Dayıdan borç' });
  log(s, `Dayın ${money(a)} verdi: "${LOAN_DAYS} gün sonra ${money(round(a * (1 + LOAN_RATE), 500))}, ona göre."`, 'warn');
}

export function canDeposit(s: GameState, amount: number): string | null {
  if (openDeposits(s).length >= MAX_DEPOSITS) return 'Dayında zaten iki emanet var';
  if (s.cash < amount) return 'Kasada yeterli para yok';
  return null;
}
export function deposit(s: GameState, amount: number) {
  addCash(s, -amount, 'diger', 'Dayıya emanet');
  addNote(s, { direction: 'alacak', amount: round(amount * (1 + DEPOSIT_RATE), 50), dueDay: s.day + DEPOSIT_DAYS, counterparty: DAYI, reason: 'Emanet para', defaultRisk: 0 });
  log(s, `${money(amount)} dayına emanet. ${DEPOSIT_DAYS} gün sonra ${money(round(amount * (1 + DEPOSIT_RATE), 50))} geri gelir.`, 'info');
}
