import { BAL, MAX_DAY } from '../constants';
import { money, round } from '../format';
import { addCash, adjTrust, log, queueEvent, uid } from '../helpers';
import { chance } from '../rng';
import type { DayReport, GameState, Note, TxCategory } from '../types';
import { carVisibleValue } from './gallery';
import { portfolioValue } from './market';

export function addNote(
  s: GameState,
  n: { direction: Note['direction']; amount: number; dueDay: number; counterparty: string; reason: string; defaultRisk?: number },
): Note {
  const note: Note = {
    id: uid(s, 'n'),
    direction: n.direction,
    amount: round(n.amount, 50),
    dueDay: n.dueDay,
    counterparty: n.counterparty,
    reason: n.reason,
    defaultRisk: n.defaultRisk ?? 0,
    rescheduled: 0,
    protested: false,
    status: 'acik',
  };
  s.ledger.notes.push(note);
  return note;
}

export const openNotes = (s: GameState, dir: Note['direction']) =>
  s.ledger.notes.filter((n) => n.status === 'acik' && n.direction === dir).sort((a, b) => a.dueDay - b.dueDay);

export const totalDebt = (s: GameState) => openNotes(s, 'borc').reduce((a, n) => a + n.amount, 0);
export const totalReceivable = (s: GameState) => openNotes(s, 'alacak').reduce((a, n) => a + n.amount, 0);

export function netWorth(s: GameState) {
  const cars = s.gallery.vehicles.filter((v) => v.status !== 'satildi').reduce((a, v) => a + carVisibleValue(v) * 0.9, 0);
  const pending = s.market.pending.reduce((a, p) => a + p.amount, 0);
  return s.cash + cars + portfolioValue(s) + pending + totalReceivable(s) * 0.7 - totalDebt(s);
}

export function payNote(s: GameState, note: Note) {
  addCash(s, -note.amount, 'senet', `Senet: ${note.counterparty}`);
  note.status = 'odendi';
  log(s, `${note.counterparty} senedi ödendi (${money(note.amount)}).`, 'good');
}

export function canPayNote(s: GameState, note: Note): string | null {
  if (note.status !== 'acik' || note.direction !== 'borc') return 'Kapalı senet';
  if (s.cash < note.amount) return 'Kasada yeterli para yok';
  return null;
}

/** 24:00'te çağrılır: vadesi gelen borç senetleri. Ödenemeyen her biri için kriz kartı açılır. */
export function beginClose(s: GameState) {
  s.closing = true;
  for (const note of openNotes(s, 'borc')) {
    if (note.dueDay > s.day) continue;
    if (s.cash >= note.amount) payNote(s, note);
    else queueEvent(s, 'senet_odenemedi', { noteId: note.id });
  }
}

function resolveReceivables(s: GameState) {
  for (const note of openNotes(s, 'alacak')) {
    if (note.dueDay > s.day) continue;
    if (chance(s, note.defaultRisk)) {
      note.rescheduled++;
      if (note.rescheduled >= 3) {
        note.status = 'karsiliksiz';
        log(s, `${note.counterparty} borcunu ödemedi, artık umut yok (${money(note.amount)}).`, 'bad');
      } else {
        note.dueDay += 3;
        note.defaultRisk = Math.min(0.9, note.defaultRisk + 0.15);
        log(s, `${note.counterparty}: "Haftaya kesin abi." Alacak 3 gün kaydı.`, 'warn');
      }
    } else {
      addCash(s, note.amount, 'alacak', `Tahsilat: ${note.counterparty}`);
      note.status = 'odendi';
      log(s, `${note.counterparty} borcunu getirdi: ${money(note.amount)}.`, 'good');
    }
  }
}

function buildReport(s: GameState, highlights: string[]): DayReport {
  const income: Partial<Record<TxCategory, number>> = {};
  const expense: Partial<Record<TxCategory, number>> = {};
  let matches = 0;
  for (const t of s.ledger.tx) {
    if (t.day !== s.day) continue;
    const bucket = t.amount >= 0 ? income : expense;
    bucket[t.category] = (bucket[t.category] ?? 0) + Math.abs(t.amount);
  }
  matches = s.pitch.slots.filter((x) => x.status === 'oynandi').length;
  return {
    day: s.day,
    income,
    expense,
    net: s.cash - s.dayStartCash,
    startCash: s.dayStartCash,
    endCash: s.cash,
    matchesPlayed: matches,
    highlights,
  };
}

export function financeDailyClose(s: GameState): string[] {
  const hl: string[] = [];
  addCash(s, -BAL.rent, 'kira', 'Günlük kira payı');
  addCash(s, -(BAL.staffWage + s.pitch.staffWageBonus), 'maas', `${s.pitch.staffName} yevmiye`);
  resolveReceivables(s);
  return hl;
}

export function finishReport(s: GameState, hl: string[]) {
  s.report = buildReport(s, hl);
  // eski hareketleri buda
  s.ledger.tx = s.ledger.tx.filter((t) => t.day > s.day - 7);
}

export function checkEnd(s: GameState) {
  if (s.protests >= 2) {
    s.phase = 'over';
    s.outcome = {
      won: false,
      title: 'İcralık oldun',
      text: 'İkinci protestodan sonra alacaklılar icraya verdi. Çarşıda adın "senedi yatan" diye anılıyor.',
      netWorth: netWorth(s),
    };
    return true;
  }
  if (s.trust <= 0) {
    s.phase = 'over';
    s.outcome = { won: false, title: 'Kimse yüzüne bakmıyor', text: 'Esnaf güvenin sıfırlandı. Ne veresiye ne senet; kepenk indi.', netWorth: netWorth(s) };
    return true;
  }
  if (s.day >= MAX_DAY) {
    const nw = netWorth(s);
    const won = nw >= 0;
    s.phase = 'over';
    s.outcome = {
      won,
      title: won ? (nw > 150000 ? 'Çarşının yeni abisi' : 'Günü kurtardın') : 'Ayaktasın ama batıksın',
      text: won
        ? `30 günü protestosuz kapattın. Net durumun ${money(nw)}. Artık büyüme zamanı.`
        : `30 gün bitti, kepenk açık ama net durumun ${money(nw)}. Borç hâlâ boğazında.`,
      netWorth: nw,
    };
    return true;
  }
  return false;
}

/** Kasa eksiye düştüyse sabah kredi kartına yazılır */
export function settleOverdraft(s: GameState) {
  if (s.cash >= 0) return;
  const amt = -s.cash;
  addCash(s, amt, 'borc_alim', 'Kredi kartından kasaya');
  addNote(s, { direction: 'borc', amount: amt * 1.06, dueDay: s.day + 7, counterparty: 'Kredi kartı', reason: 'Eksi kasanın faizi' });
  adjTrust(s, -2);
  log(s, `Kasa eksideydi, ${money(amt)} kredi kartından çekildi (%6 faizle 7 gün).`, 'warn');
}
