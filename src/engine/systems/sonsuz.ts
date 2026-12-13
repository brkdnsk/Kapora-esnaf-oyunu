/**
 * Sonsuz mod (panel kararı C11): 6. bölümden sonra ya da baştan seçilirse oyun bölüm sonunda bitmez.
 * Her 30 günde mevsim döner, yeni senetler gelir; her hafta üç hedef çıkar. Batana kadar oynanır.
 */
import { diff } from '../difficulty';
import { money } from '../format';
import { addCash, log } from '../helpers';
import { ek } from '../tr';
import type { GameState, WeekGoal, WeekGoalKind } from '../types';
import { gainXp } from './career';
import { addSeasonNotes, netWorth, season } from './finance';
import { galleryOpen } from './gallery';
import { MEVSIM, mevsimOf } from './mevsim';

export const isEndless = (s: GameState) => !!s.endless;
export const weekOf = (day: number) => Math.floor((day - 1) / 7);
export const weekNo = (s: GameState) => weekOf(s.day) + 1;
export const WEEK_XP = 40;
export const ALL_WEEK_XP = 60;
export const weekCash = (s: GameState) => 5000 + 2500 * Math.min(8, season(s));

const tot = (s: GameState) => s.career?.tot ?? { sales: 0, matches: 0 };
const kantinSince = (s: GameState, day: number) =>
  s.ledger.tx.filter((t) => t.day >= day && t.category === 'kantin' && t.amount > 0).reduce((a, t) => a + t.amount, 0);
const round = (n: number, k: number) => Math.round(n / k) * k;

export function goalText(g: WeekGoal): string {
  switch (g.kind) {
    case 'net': return `Net durumunu ${money(g.target - g.base)} büyüt`;
    case 'matches': return `Ana sahada ${g.target} maç oynat`;
    case 'sales': return `${g.target} araç sat`;
    case 'kantin': return `Kantinden ${money(g.target)} ciro`;
    case 'trust': return `Esnaf güvenini ${ek(g.target, 'e')} çıkar`;
  }
}
export function goalProgress(s: GameState, g: WeekGoal): [number, number] {
  switch (g.kind) {
    case 'net': return [Math.round(netWorth(s)) - g.base, g.target - g.base];
    case 'matches': return [tot(s).matches - g.base, g.target];
    case 'sales': return [tot(s).sales - g.base, g.target];
    case 'kantin': return [kantinSince(s, s.weekly?.startDay ?? s.day), g.target];
    case 'trust': return [Math.floor(s.trust), g.target];
  }
}

function hash(a: number, b: number) {
  let h = (a ^ 0x9e3779b9) + b * 0x85ebca6b;
  h = Math.imul(h ^ (h >>> 16), 0x7feb352d);
  h = Math.imul(h ^ (h >>> 15), 0x846ca68b);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/** Hafta başında üç hedef (ana RNG'ye dokunmaz) */
export function rollWeek(s: GameState) {
  if (!s.endless) return;
  const w = weekOf(s.day);
  if (s.weekly?.week === w) return;
  const sn = Math.min(6, season(s));
  const nw = netWorth(s);
  const T = tot(s);
  const pool: WeekGoal[] = [
    { kind: 'net', target: Math.round(nw) + round(Math.max(25000, Math.abs(nw) * 0.1), 5000), base: Math.round(nw), done: false },
    { kind: 'matches', target: 22, base: T.matches, done: false },
    { kind: 'kantin', target: (1500 + 500 * sn) * 5, base: 0, done: false },
    { kind: 'trust', target: Math.min(95, Math.floor(s.trust) + 6), base: 0, done: false },
  ];
  if (galleryOpen(s)) pool.push({ kind: 'sales', target: 3, base: T.sales, done: false });
  if (s.trust >= 90) pool.splice(3, 1);
  const goals: WeekGoal[] = [];
  let k = 0;
  while (goals.length < 3 && k < 60) {
    const g = pool[Math.floor(hash(s.seed + k * 104729, w) * pool.length)];
    k++;
    if (!goals.some((x) => x.kind === g.kind)) goals.push(g);
  }
  s.weekly = { week: w, startDay: w * 7 + 1, goals, streak: s.weekly?.streak ?? 0, done: s.weekly?.done ?? 0 };
}

export function checkWeek(s: GameState) {
  const W = s.weekly;
  if (!s.endless || !W || W.week !== weekOf(s.day)) return;
  for (const g of W.goals) {
    if (g.done) continue;
    const [v, t] = goalProgress(s, g);
    if (v < t) continue;
    g.done = true;
    const c = weekCash(s);
    addCash(s, c, 'yan_gelir', `Haftanın hedefi: ${goalText(g)}`);
    gainXp(s, WEEK_XP);
    log(s, `Haftanın hedefi tamam: ${goalText(g)}. +${money(c)}, +${WEEK_XP} puan`, 'good');
  }
}

/** Haftanın son gecesi: özet, seri ve sandık */
export function weekClose(s: GameState) {
  if (!s.endless || s.day % 7 !== 0 || !s.weekly) return;
  checkWeek(s);
  const W = s.weekly;
  const n = W.goals.filter((g) => g.done).length;
  if (n === W.goals.length) {
    W.streak++;
    W.done++;
    gainXp(s, ALL_WEEK_XP);
    s.chests = (s.chests ?? 0) + 1;
    log(s, `${W.week + 1}. haftanın üç hedefi de tamam! Seri ${W.streak} hafta. Haftalık sandık kazandın.`, 'good');
  } else {
    W.streak = 0;
    log(s, `${W.week + 1}. hafta bitti: ${n}/${W.goals.length} hedef.`, n ? 'info' : 'warn');
  }
}

/** Sonsuz modda bölüm sonu: oyun bitmez, mevsim döner, yeni senetler gelir */
export function rollSeason(s: GameState) {
  const sn = season(s) + 1;
  s.season = sn;
  s.seasonEnd = s.day + 30;
  s.seasonTarget = 0;
  addSeasonNotes(s, sn, diff(s).debtMul);
  log(s, `Yeni mevsim: ${MEVSIM[mevsimOf(s)].label}. Kira zamlandı, yeni senetler geldi.`, 'warn');
  log(s, MEVSIM[mevsimOf(s)].intro, 'info');
}

// ───────────── haftalık sandık (C13) ─────────────
/** Haftada en az bu kadar gün üç işin de bitmesi sandık açar */
export const CHEST_STARS = 3;
export const weekStars = (s: GameState) => (s.career?.starsWeek === weekOf(s.day) ? s.career?.stars ?? 0 : 0);
/** Haftanın son gecesi: işleri bitirilen gün sayısı yeterliyse sandık */
export function chestWeekClose(s: GameState) {
  if (s.day % 7 !== 0) return;
  const n = weekStars(s);
  if (n >= CHEST_STARS) {
    s.chests = (s.chests ?? 0) + 1;
    log(s, `Bu hafta ${n} gün günün işlerini bitirdin: haftalık sandık kazandın!`, 'good');
  } else log(s, `Bu hafta ${n}/${CHEST_STARS} gün işleri bitirdin; sandık için en az ${CHEST_STARS} gün gerekiyordu.`, 'info');
}
export function openChest(s: GameState) {
  if ((s.chests ?? 0) > 0) s.chests! -= 1;
}
