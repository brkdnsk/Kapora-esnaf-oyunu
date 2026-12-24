import * as arsa from './arsa';
import { macSkor } from './skor';
import { extrasValue } from './tesis';
import { branchesValue } from './sube';
import { kompleksValue } from './kompleks';
import { clubValue } from './kulup';
import { BAL, MAX_DAY } from '../constants';
import { money, round } from '../format';
import { addCash, adjTrust, log, queueEvent, uid } from '../helpers';
import { chance } from '../rng';
import type { DayReport, GameState, Note, TxCategory } from '../types';
import { carVisibleValue } from './gallery';
import { portfolioValue } from './market';
import { MEVSIM, mevsimOf } from './mevsim';
import { rollSeason } from './sonsuz';
import { missedToday } from './rhythm';
import { bizValue } from './business';
import { chapterDone, chapterNo, chapterOf, chapterReqs, FINAL_CHAPTER, gainXp, perkRent } from './career';
import { ek } from '../tr';
import { districtOf } from './tasinma';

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

/** Bugünkü saha kirası (arsa hissesine göre azalır) */
/** Kasadan önümüzdeki `days` günün borç senetleri ayrılınca boşta kalan para (eksi olabilir) */
export const freeCash = (s: GameState, days = 7) => s.cash - openNotes(s, 'borc').filter((n) => n.dueDay <= s.day + days).reduce((a, n) => a + n.amount, 0);

/** Uzun oyun: her 30 günde kira ve senet büyümesi. Dikkatli oynayan borcu çevirebilsin diye yumuşak; 9. dönemde durur. */
export const DONEM = { kira: 0.15, ilk: 0.8, sonra: 0.8, adim: 0.15 };
const kiraMul = (sn: number) => 1 + DONEM.kira * (Math.min(9, sn) - 1);
export const rentToday = (s: GameState) => BAL.rent * kiraMul(season(s)) * perkRent(s) * (s.difficulty === 'kolay' ? 0.7 : 1) * arsa.rentMul(s) * districtOf(s).rent;

export function netWorth(s: GameState) {
  const cars = s.gallery.vehicles
    .filter((v) => v.status !== 'satildi')
    .reduce((a, v) => a + (v.consign ? Math.max(0, carVisibleValue(v) * 0.9 - v.consign.payout) : carVisibleValue(v) * 0.9), 0);
  // dayıya bırakılan emanet güvenli: tam sayılır; diğer alacaklar %70
  const recv = openNotes(s, 'alacak').reduce((a, n) => a + n.amount * (n.counterparty === 'Dayın' ? 1 : 0.7), 0);
  return s.cash + cars + portfolioValue(s) + recv + bizValue(s) + extrasValue(s) + branchesValue(s) + kompleksValue(s) + clubValue(s) + arsa.value(s) - totalDebt(s);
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

/** Senet kırdırma: alacak senedini vadesinden önce sarrafa iskontoyla sat */
export const DISCOUNTER = 'Sarraf Nuri';
export function discountRate(s: GameState, note: Note) {
  const days = Math.max(0, note.dueDay - s.day);
  return Math.min(0.45, Math.max(0.04, 0.03 + 0.005 * days + 0.35 * note.defaultRisk));
}
export const discountCash = (s: GameState, note: Note) => Math.floor((note.amount * (1 - discountRate(s, note))) / 100) * 100;
export function canDiscount(s: GameState, note: Note): string | null {
  if (note.status !== 'acik' || note.direction !== 'alacak') return 'Kapalı senet';
  if (note.dueDay <= s.day) return 'Vadesi bugün; sarraf almaz';
  if (s.minute < 9 * 60 || s.minute > 18 * 60) return 'Sarraf 09:00–18:00 arası açık';
  return null;
}
export function discountNote(s: GameState, note: Note) {
  const cash = discountCash(s, note);
  addCash(s, cash, 'alacak', `Senet kırdırma: ${note.counterparty} (${DISCOUNTER})`);
  note.status = 'odendi';
  log(s, `${note.counterparty} senedini ${ek(DISCOUNTER, 'e')} kırdırdın: ${money(note.amount)} yerine ${money(cash)} nakit.`, 'info');
  return 20;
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
  const played = s.pitch.slots.filter((x) => x.status === 'oynandi');
  matches = played.length;
  const macs = played.filter((x) => x.lig === undefined && x.teamName).map((x) => {
    const m = macSkor(s, x);
    return { hour: x.hour, team: x.teamName, a: m.a, b: m.b, star: m.star, starGoals: m.starGoals, kavga: m.kavga };
  });
  return {
    day: s.day,
    income,
    expense,
    net: s.cash - s.dayStartCash,
    startCash: s.dayStartCash,
    startNet: s.dayStartNet,
    endNet: Math.round(netWorth(s)),
    endCash: s.cash,
    matchesPlayed: matches,
    highlights,
    ...(macs.length ? { macs } : {}),
  };
}

export function financeDailyClose(s: GameState): string[] {
  const hl: string[] = [];
  const rent = rentToday(s);
  if (rent > 0) addCash(s, -rent, 'kira', 'Günlük kira payı');
  resolveReceivables(s);
  return hl;
}

export function finishReport(s: GameState, hl: string[]) {
  s.report = buildReport(s, hl);
  const m = missedToday(s);
  if (m) s.report.missed = { ...m };
  s.netHist = [...(s.netHist ?? []), Math.round(netWorth(s))].slice(-120);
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
  if (s.endless) {
    const nw = netWorth(s);
    if (chapterDone(s, nw)) completeChapter(s, nw);
    if (s.day >= seasonEnd(s)) rollSeason(s);
    return false;
  }
  if (s.day >= seasonEnd(s)) {
    const nw = netWorth(s);
    const sn = season(s);
    const ch = chapterOf(sn);
    const target = s.seasonTarget ?? ch.target;
    const miss = chapterReqs(s, ch).filter((r) => !r.ok);
    const bizOk = miss.length === 0;
    const won = nw >= target && bizOk;
    const finale = won && sn === FINAL_CHAPTER;
    s.phase = 'over';
    if (won) gainXp(s, 80 + 40 * sn);
    s.outcome = {
      won,
      title: won
        ? finale
          ? 'Şehrin efsanesi oldun!'
          : sn === 1
            ? nw > 150000 ? 'Çarşının yeni abisi' : 'Günü kurtardın'
            : `${sn}. bölüm tamam: ${ch.title}`
        : sn > 1
          ? 'Hedef tutmadı'
          : 'Ayaktasın ama batıksın',
      text: won
        ? finale
          ? `Dayının borç batağındaki dükkânını çarşının en büyük işine çevirdin. Net durumun ${money(nw)}. Kariyer tamam; istersen serbest sezonlarla rekor kovala.`
          : `${ch.title} bölümünü bitirdin. Net durumun ${money(nw)}. Sırada: ${chapterOf(sn + 1).title}. ${chapterOf(sn + 1).goal}`
        : !bizOk
          ? `Sezon bitti. Eksik kalan şart: ${miss.map((r) => `${r.label} ${r.cur}/${r.need}`).join(', ')}. Net durumun ${money(nw)}.`
          : target > 0
            ? `Sezon bitti; hedef ${money(target)} net değerdi, sende ${money(nw)} var.`
            : `30 gün bitti, kepenk açık ama net durumun ${money(nw)}. Borç hâlâ boğazında.`,
      netWorth: nw,
    };
    return true;
  }
  return false;
}

export const season = (s: GameState) => s.season ?? 1;
export const seasonEnd = (s: GameState) => s.seasonEnd ?? MAX_DAY;
export const seasonTarget = (sn: number) => chapterOf(sn).target;

/** Kazanılan sezonun ardından yeni sezon: daha büyük senetler, daha yüksek hedef */
export function canContinueSeason(s: GameState) {
  return s.phase === 'over' && !!s.outcome?.won;
}
export function continueSeason(s: GameState, debtMul: number) {
  const sn = season(s) + 1;
  s.season = sn;
  s.seasonEnd = s.day + 30;
  s.seasonTarget = seasonTarget(sn);
  s.outcome = null;
  s.endless = true;
  s.chapter = sn;
  addSeasonNotes(s, sn, debtMul);
  log(s, `${sn}. bölüm başladı: ${chapterOf(sn).goal} Kira ilk günlere göre %${Math.round((kiraMul(sn) - 1) * 100)} yukarıda.`, 'good');
  log(s, MEVSIM[mevsimOf(s)].intro, 'info');
  log(s, 'Artık oyun bölüm sonunda bitmiyor: bölümler hedef, her hafta üç hedef, her 30 günde yeni senetler. Batana kadar sürer.', 'good');
}

/** Dönem senetlerinin açıklamaları (bölüm kartı bunları toplar) */
export const DONEM_SENET = ['Dükkân kirası (yıllık zam farkı)', 'Yeni dönem kredi taksiti', 'Toplu araç senedi', 'Vergi ve SGK yapılandırması'];

/** Yeni sezonun senetleri (sezon arttıkça büyür, sonsuz modda sınırlı) */
export function addSeasonNotes(s: GameState, sn: number, debtMul: number) {
  const k = Math.min(sn, 9);
  const m = debtMul * districtOf(s).debt * (k === 2 ? DONEM.ilk : DONEM.sonra + DONEM.adim * (k - 2));
  const d0 = s.day;
  addNote(s, { direction: 'borc', amount: 50000 * m, dueDay: d0 + 6, counterparty: 'Galeri sahibi', reason: DONEM_SENET[0] });
  addNote(s, { direction: 'borc', amount: 80000 * m, dueDay: d0 + 13, counterparty: 'Esnaf Kooperatifi', reason: DONEM_SENET[1] });
  addNote(s, { direction: 'borc', amount: 80000 * m, dueDay: d0 + 20, counterparty: 'Oto pazarı Cevdet', reason: DONEM_SENET[2] });
  addNote(s, { direction: 'borc', amount: 50000 * m, dueDay: d0 + 27, counterparty: 'Vergi dairesi', reason: DONEM_SENET[3] });
}

/** Bölüm hedefi tuttu: puan, harçlık, kutlama kartı; sıradaki bölüm başlar (oyun sürer) */
export function completeChapter(s: GameState, nw: number) {
  const n = chapterNo(s);
  const ch = chapterOf(n);
  gainXp(s, 80 + 40 * n);
  const bonus = 10000 * n;
  addCash(s, bonus, 'yan_gelir', `${n}. bölüm tamam: dayıdan hediye`);
  s.chapter = n + 1;
  s.chests = (s.chests ?? 0) + 1;
  log(s, `${n}. bölüm tamam: ${ch.title}! Net durumun ${money(nw)}. Dayıdan ${money(bonus)} hediye ve bir sandık.`, 'good');
  queueEvent(s, 'bolum_tamam', { n, title: ch.title, nw: Math.round(nw), bonus, finale: n === FINAL_CHAPTER });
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
