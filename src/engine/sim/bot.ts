import { doorOfferFair } from '../systems/rhythm';
import { getEventView, newGame, step, type Action } from '../index';
import type { GameState } from '../types';
import { carVisibleValue } from '../systems/gallery';
import { openNotes, netWorth } from '../systems/finance';
import { chapterNo } from '../systems/career';
import { MAINTENANCE } from '../constants';
import type { Difficulty } from '../difficulty';
import { BIZ, BIZ_IDS, lockedReason } from '../systems/business';
import { canStartLig, LIG_COST } from '../systems/lig';

/**
 * pasif: olaylarda ilk seçeneği seçer, başka hiçbir şey yapmaz (alt sınır).
 * usta : makul bir oyuncu gibi oynar — bakım, ekspertiz, tamir, pazarlık, acil satılık araç al-sat,
 *        senet gecesi önce dayı/kısmi ödeme, gerekirse toptancıya basar.
 */
export type Policy = 'pasif' | 'usta';

export interface GameStats {
  won: boolean;
  netWorth: number;
  protests: number;
  tefeci: number;
  firstSaleDay: number | null;
  flips: number;
  flipProfit: number;
  biz: number;
  minCash: number;
  crisisNights: number;
  over: boolean;
}

const CHECKPOINTS = [8 * 60, 10 * 60 + 30, 14 * 60, 17 * 60];

function debtWithin(s: GameState, days: number) {
  return openNotes(s, 'borc').filter((n) => n.dueDay <= s.day + days).reduce((a, n) => a + n.amount, 0);
}

function pickChoice(s: GameState): number {
  const v = getEventView(s)!;
  const ok = (i: number) => i >= 0 && i < v.choices.length && !v.choices[i].disabled;
  const find = (p: (l: string) => boolean) => v.choices.findIndex((c, i) => ok(i) && p(c.label));
  if (s.activeEvent!.defId === 'kapi_musterisi') {
    if (doorOfferFair(s, s.activeEvent!.ctx as { carId: string; offer: number }) && ok(0)) return 0;
    return v.choices.length - 1;
  }
  if (s.activeEvent!.defId === 'pert_ihalesi') {
    // makul oyuncu: tamir dahil parası ve yakın borcu karşılıyorsa "biraz üstü" teklif verir
    const c = s.activeEvent!.ctx as { value: number; vehicle: { revealed: { repairCost: number }[] } };
    const cost = Math.round(c.value * 0.55) + c.vehicle.revealed.reduce((a, d) => a + d.repairCost, 0);
    return s.cash - debtWithin(s, 7) - 30000 > cost && ok(2) ? 2 : 0;
  }
  if (s.activeEvent!.defId === 'senet_odenemedi') {
    for (const p of [(l: string) => l.startsWith('Dayını'), (l: string) => l.startsWith('Sarrafı'), (l: string) => l.startsWith('Kasadakini'), (l: string) => l.startsWith('Erteleme'), (l: string) => l.startsWith('Tefeci')]) {
      const i = find(p);
      if (i >= 0) return i;
    }
  }
  if (v.tag === 'hayat') {
    // makul oyuncu: huzur düşükse ilgilenir, değilse orta yolu seçer
    if ((s.life?.huzur ?? 55) < 40) return Math.max(0, v.choices.findIndex((_, i) => ok(i)));
    if (ok(1)) return 1;
  }
  return Math.max(0, v.choices.findIndex((_, i) => ok(i)));
}

function negotiate(s: GameState): Action {
  const n = s.negotiation!;
  if (n.result) return { type: 'NEG_CLOSE' };
  const car = n.side === 'alis' ? s.gallery.offers.find((o) => o.id === n.refId)?.vehicle : s.gallery.vehicles.find((v) => v.id === n.refId);
  if (!car) return { type: 'NEG_LEAVE' };
  const visible = carVisibleValue(car);
  const their = n.current;
  if (n.mode !== 'nakit' && n.modes.includes('nakit')) return { type: 'NEG_MODE', mode: 'nakit' };
  const r = (x: number) => Math.round(x / 1000) * 1000;
  if (n.side === 'alis') {
    if (their <= visible * 0.88) return { type: 'NEG_ACCEPT' };
    if (n.final) return their <= visible * 0.93 ? { type: 'NEG_ACCEPT' } : { type: 'NEG_LEAVE' };
    const mine = n.lastMine === null ? r(their * 0.87) : r((n.lastMine + their) / 2);
    return { type: 'NEG_OFFER', amount: Math.min(mine, their) };
  }
  // satış: vadesi yaklaşan borç varsa daha kolay razı ol
  const urgent = debtWithin(s, 1) > s.cash;
  if (their >= visible * (urgent ? 0.9 : 0.97)) return { type: 'NEG_ACCEPT' };
  if (n.final) return their >= visible * (urgent ? 0.85 : 0.9) ? { type: 'NEG_ACCEPT' } : { type: 'NEG_LEAVE' };
  const mine = n.lastMine === null ? r(Math.max(their * 1.06, visible)) : r((n.lastMine + their) / 2);
  return { type: 'NEG_OFFER', amount: Math.max(mine, their) };
}

function plan(s: GameState): Action[] {
  const out: Action[] = [];
  const buffer = debtWithin(s, 2);
  const free = s.cash - buffer;
  // personel morali
  for (const x of s.staff) if (x.mood < 30 && free > 5000) out.push({ type: 'TIP', id: x.id });
  // bakım
  for (const k of ['zemin', 'soyunma', 'kantin', 'isik'] as const) {
    const lim = k === 'kantin' ? 40 : 50;
    if (s.pitch.facilities[k].condition < lim && free > MAINTENANCE[k].cost + 5000) out.push({ type: 'MAINTAIN', key: k });
  }
  // (borçlar karşılanıyorsa) yeni dükkân
  if (s.minute < 12 * 60) {
    const spare = s.cash - debtWithin(s, 7) - 30000;
    const id = BIZ_IDS.find((x) => !lockedReason(s, x));
    if (!process.env.NOBIZ && id && spare > BIZ[id].cost) out.push({ type: 'BIZ_OPEN', id, senet: false });
    // mahalle ligi: kasa rahatsa kur
    if (!process.env.NOLIG && !canStartLig(s) && s.cash - debtWithin(s, 3) > LIG_COST + 5000) out.push({ type: 'LIG_START' });
  }
  // stok: ekspertiz, tamir, ilan
  for (const v of s.gallery.vehicles) {
    if (v.status !== 'stokta') continue;
    if (!v.expertiseDone && free > 8000) out.push({ type: 'CAR_EXPERTISE', id: v.id });
    for (const d of v.revealed) if (d.repairCost > 0 && d.valueHit > d.repairCost * 1.2 && free > d.repairCost + 10000) out.push({ type: 'CAR_REPAIR', id: v.id, defectId: d.id });
    const target = Math.round((carVisibleValue(v) * (debtWithin(s, 2) > s.cash ? 0.97 : 1.03)) / 1000) * 1000;
    if (v.listPrice !== target) out.push({ type: 'CAR_LIST', id: v.id, price: target });
  }
  // nakit sıkışıklığı: senet bugün ve kasa yetmiyorsa 17:00'de toptancıya bas
  const dueToday = openNotes(s, 'borc').filter((n) => n.dueDay <= s.day).reduce((a, n) => a + n.amount, 0);
  if (s.minute >= 17 * 60 && dueToday > s.cash) {
    const car = s.gallery.vehicles.filter((v) => v.status === 'stokta').sort((a, b) => carVisibleValue(a) - carVisibleValue(b))[0];
    if (car) out.push({ type: 'CAR_QUICK_SELL', id: car.id });
  }
  // al-sat: acil satılık / sahibinden, önce ekspertiz
  const stock = s.gallery.vehicles.filter((v) => v.status !== 'satildi').length;
  if ((s.day - 1) % 30 < 24 && stock < s.gallery.capacity) {
    const cands = s.gallery.offers
      .filter((o) => o.sellerType !== 'galerici')
      .sort((a, b) => carVisibleValue(b.vehicle) / b.ask - carVisibleValue(a.vehicle) / a.ask);
    for (const o of cands) {
      const vis = carVisibleValue(o.vehicle);
      const affordable = s.cash - debtWithin(s, 5) - 15000 > o.ask * 0.9;
      if (!affordable) continue;
      if (!o.vehicle.expertiseDone) { out.push({ type: 'OFFER_EXPERTISE', id: o.id }); break; }
      if (o.ask <= vis * 1.1) { out.push({ type: 'NEG_START_BUY', id: o.id }); break; }
    }
  }
  return out;
}

export interface Tracker { minCash: number; crisisNights: number; firstSaleDay: number | null; seen: Set<string>; cats: Record<string, number>; cards?: Record<string, number>; /** kartın açıldığı günler (kart diyeti ölçümü) */ cardDays?: Record<string, number[]> }
export const newTracker = (): Tracker => ({ minCash: Infinity, crisisNights: 0, firstSaleDay: null, seen: new Set(), cats: {} });

export function playGame(seed: number, policy: Policy = 'usta', difficulty: Difficulty = 'normal', track: Tracker = newTracker(), maxSteps = 30000, seasons = 1, endless = false): GameState {
  return playFrom(newGame(seed, difficulty, 'Elif', [], endless), policy, track, maxSteps * seasons, endless ? 999 : seasons);
}

/** Var olan bir durumdan (ör. eski kayıt) botla oynamaya devam eder */
export function playFrom(s: GameState, policy: Policy = 'usta', track: Tracker = newTracker(), maxSteps = 30000, seasons = 1): GameState {
  const done = new Set<string>();
  for (let i = 0; i < maxSteps; i++) {
    if (s.phase === 'over') {
      if (s.outcome?.won && (s.season ?? 1) < seasons) { s = step(s, { type: 'CONTINUE_SEASON' }); continue; }
      break;
    }
    // yeni yapıda oyun bitmez: ölçüm için 30 × sezon günde dur
    if (s.phase === 'dayEnd' && s.day >= 30 * seasons) break;
    track.minCash = Math.min(track.minCash, s.cash);
    if (track.cards && s.activeEvent && !track.seen.has(s.activeEvent.uid)) {
      track.seen.add(s.activeEvent.uid);
      track.cards[s.activeEvent.defId] = (track.cards[s.activeEvent.defId] ?? 0) + 1;
      if (track.cardDays) (track.cardDays[s.activeEvent.defId] ??= []).push(s.day);
    }
    if (track.firstSaleDay === null && s.gallery.vehicles[0]?.status === 'satildi') track.firstSaleDay = s.day;
    if (s.activeEvent?.defId === 'senet_odenemedi' && !track.seen.has(s.activeEvent.ctx.noteId + s.day)) {
      track.seen.add(s.activeEvent.ctx.noteId + s.day);
      track.crisisNights++;
    }
    if (s.phase === 'dayEnd') {
      const r = s.report!;
      for (const [k, v] of Object.entries(r.income)) track.cats[k] = (track.cats[k] ?? 0) + (v ?? 0);
      for (const [k, v] of Object.entries(r.expense)) track.cats[k] = (track.cats[k] ?? 0) - (v ?? 0);
      s = step(s, { type: 'START_NEXT_DAY' });
      continue;
    }
    if (s.negotiation) {
      const a: Action = policy === 'pasif' ? (s.negotiation.result ? { type: 'NEG_CLOSE' } : { type: 'NEG_ACCEPT' }) : negotiate(s);
      const t = step(s, a);
      // geçersiz hamle: gerçek oyuncu gibi kalkıp gider
      s = t === s ? step(s, { type: 'NEG_LEAVE' }) : t;
      continue;
    }
    if (s.activeEvent) {
      s = step(s, { type: 'RESOLVE', choice: policy === 'pasif' ? Math.max(0, getEventView(s)!.choices.findIndex((c) => !c.disabled)) : pickChoice(s) });
      continue;
    }
    if (policy === 'usta') {
      const cp = CHECKPOINTS.filter((c) => c <= s.minute && !done.has(`${s.day}-${c}`)).pop();
      if (cp !== undefined) {
        for (const c of CHECKPOINTS) if (c <= s.minute) done.add(`${s.day}-${c}`);
        for (const a of plan(s)) {
          if (s.activeEvent || s.negotiation) break;
          s = step(s, a);
        }
        continue;
      }
      const next = CHECKPOINTS.find((c) => c > s.minute);
      s = step(s, next ? { type: 'TICK', minutes: next - s.minute } : { type: 'END_DAY' });
      continue;
    }
    s = step(s, { type: 'END_DAY' });
  }
  return s;
}

export function statsOf(s: GameState, track: Tracker): GameStats {
  const bought = s.gallery.vehicles.filter((v) => v.status === 'satildi' && v.id !== 'c1');
  return {
    won: s.phase !== 'over' && chapterNo(s) > 1,
    netWorth: netWorth(s),
    protests: s.protests,
    tefeci: s.ledger.notes.filter((n) => n.counterparty === 'Tefeci Kâzım').length,
    firstSaleDay: track.firstSaleDay,
    flips: bought.length,
    flipProfit: bought.reduce((a, v) => a + (v.soldFor ?? 0) - v.boughtFor, 0),
    biz: Object.keys(s.biz ?? {}).length,
    minCash: track.minCash,
    crisisNights: track.crisisNights,
    over: s.phase === 'over',
  };
}

export function simulate(policy: Policy, difficulty: Difficulty, n: number, seed0 = 1000) {
  const all: GameStats[] = [];
  for (let i = 0; i < n; i++) {
    const tr = newTracker();
    all.push(statsOf(playGame(seed0 + i, policy, difficulty, tr), tr));
  }
  const avg = (f: (g: GameStats) => number) => all.reduce((a, g) => a + f(g), 0) / n;
  const pct = (f: (g: GameStats) => boolean) => Math.round((all.filter(f).length / n) * 100);
  const sorted = all.map((g) => g.netWorth).sort((a, b) => a - b);
  return {
    policy, difficulty, n,
    winPct: pct((g) => g.won),
    icraPct: pct((g) => g.protests >= 2),
    tefeciPct: pct((g) => g.tefeci > 0),
    crisisAvg: avg((g) => g.crisisNights),
    medianNet: sorted[Math.floor(n / 2)],
    p10Net: sorted[Math.floor(n * 0.1)],
    p90Net: sorted[Math.floor(n * 0.9)],
    saleDay: avg((g) => g.firstSaleDay ?? 31),
    flips: avg((g) => g.flips),
    flipProfit: avg((g) => g.flipProfit),
    biz: avg((g) => g.biz),
    stuck: pct((g) => !g.over),
  };
}

export function fmtReport(r: ReturnType<typeof simulate>) {
  const k = (x: number) => `${Math.round(x / 1000)}B`;
  return `[${r.difficulty}/${r.policy}] kazanma %${r.winPct} · icra %${r.icraPct} · tefeci %${r.tefeciPct} · kriz gecesi ${r.crisisAvg.toFixed(1)} · net medyan ${k(r.medianNet)} (p10 ${k(r.p10Net)}, p90 ${k(r.p90Net)}) · sedan satış günü ${r.saleDay.toFixed(1)} · al-sat ${r.flips.toFixed(1)} adet / ${k(r.flipProfit)} · dükkân ${r.biz.toFixed(1)} · takılan %${r.stuck}`;
}
