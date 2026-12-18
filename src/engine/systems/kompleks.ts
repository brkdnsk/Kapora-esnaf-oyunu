/**
 * Ana tesisin büyümesi (panel kararı C10): ilk saha → ikinci açık saha → kapalı saha.
 * Ek sahalar gün içinde ayrıca oynanmaz; akşam ana sahadan taşan takımlarla dolar, gece özetlenir.
 */
import { WEEKDAY_DEMAND } from '../constants';
import { addCash, adjTrust, clamp, log, queueEvent, weekday } from '../helpers';
import { randRange } from '../rng';
import type { GameState, Kompleks } from '../types';
import { rankIndex } from './career';
import { addNote, season } from './finance';
import { mevsimOf } from './mevsim';

export interface KompleksLevel { lv: number; name: string; cost: number; desc: string; days: number }
export const LEVELS: KompleksLevel[] = [
  { lv: 1, name: 'İkinci saha', cost: 150000, days: 5, desc: 'Ana sahanın yanına ikinci açık saha. Akşamları yer bulamayan takımlar buraya yazılır; sahacın yönetir.' },
  { lv: 2, name: 'Kapalı saha', cost: 280000, days: 7, desc: 'Balonlu kapalı saha: yağmur, kar, soğuk fark etmez. Kışın en çok aranan saha, fiyatı da biraz yüksek.' },
];
export const MAX_LEVEL = LEVELS.length;
export const MAINT = 5000;
export const SLOTS = 5;

export const kompleks = (s: GameState): Kompleks => s.pitch.kompleks ?? { level: 0, condition: 100, invested: 0, lastMatches: 0, lastNet: 0 };
export const level = (s: GameState) => s.pitch.kompleks?.level ?? 0;
export const nextLevel = (s: GameState) => LEVELS[level(s)] ?? null;

export const EARLY_DAY = 12;
export const EARLY_TRUST = 50;
export const building = (s: GameState) => s.pitch.kompleks?.building;
export function kompleksLocked(s: GameState): string | null {
  if (season(s) >= 2 || rankIndex(s) >= 2) return null;
  if (s.day >= EARLY_DAY && s.trust >= EARLY_TRUST) return null;
  return `${EARLY_DAY}. günden sonra, esnaf güveni ${EARLY_TRUST} olunca açılır`;
}
export function canBuild(s: GameState): string | null {
  const l = kompleksLocked(s);
  if (l) return l;
  const n = nextLevel(s);
  if (!n) return 'Kompleks tamam';
  if (building(s)) return 'İnşaat sürüyor';
  if (s.cash < n.cost) return 'Kasada yeterli para yok';
  return null;
}
/** Senetle inşaat: %30 peşin, kalanı %12 vade farkıyla üç senet (10, 17, 24 gün sonra) */
export const DOWN = 0.3;
export const VADE = 0.12;
export const downPayment = (n: KompleksLevel) => Math.round(n.cost * DOWN);
export const installment = (n: KompleksLevel) => Math.round((n.cost * (1 - DOWN) * (1 + VADE)) / 3 / 50) * 50;
export function canBuildSenet(s: GameState): string | null {
  const l = kompleksLocked(s);
  if (l) return l;
  const n = nextLevel(s);
  if (!n) return 'Kompleks tamam';
  if (building(s)) return 'İnşaat sürüyor';
  if (s.ledger.notes.some((x) => x.status === 'acik' && x.counterparty === MUTEAHHIT)) return 'Müteahhide önceki senetler ödenmeden olmaz';
  if (s.cash < downPayment(n)) return 'Peşinat için kasada yeterli para yok';
  return null;
}
export const MUTEAHHIT = 'Müteahhit Kadir';
export function build(s: GameState, senet = false) {
  const n = nextLevel(s)!;
  if (senet) {
    const down = downPayment(n);
    addCash(s, -down, 'yatirim_tesis', `${n.name} inşaatı · peşinat`);
    [10, 17, 24].forEach((d, i) => addNote(s, { direction: 'borc', amount: installment(n), dueDay: s.day + d, counterparty: MUTEAHHIT, reason: `${n.name} taksit ${i + 1}/3` }));
  } else addCash(s, -n.cost, 'yatirim_tesis', `${n.name} inşaatı`);
  const k = kompleks(s);
  s.pitch.kompleks = { ...k, invested: k.invested + n.cost, building: { lv: n.lv, done: 0, days: n.days } };
  log(s, `${n.name} inşaatı başladı: iskele kuruldu, kepçe geldi. ${n.days} gün sürecek.`, 'good');
}
const STAGES = ['Temel kazıldı', 'Zemin döküldü', 'Direkler dikildi', 'Halı serildi', 'Işıklar takıldı', 'Fileler gerildi', 'Son boya'];
/** Gece: inşaat bir gün ilerler; bitince açılış töreni kartı */
function buildProgress(s: GameState) {
  const k = s.pitch.kompleks;
  const b = k?.building;
  if (!k || !b) return;
  b.done++;
  const n = LEVELS[b.lv - 1];
  if (b.done < b.days) {
    log(s, `${n.name} inşaatı: ${STAGES[Math.min(STAGES.length - 1, Math.floor((b.done / b.days) * STAGES.length))]}. (${b.done}/${b.days} gün)`, 'info');
    return;
  }
  k.level = b.lv;
  k.condition = 100;
  k.building = undefined;
  adjTrust(s, 2);
  log(s, `${n.name} bitti! Akşamları artık ${b.lv + 1} sahada top oynanıyor.`, 'good');
  queueEvent(s, 'kompleks_acilis', { name: n.name });
}
export function canMaintain(s: GameState): string | null {
  const k = s.pitch.kompleks;
  if (!k?.level) return 'Ek saha yok';
  if (k.condition >= 92) return 'Zaten iyi durumda';
  if (s.cash < MAINT) return 'Kasada yeterli para yok';
  return null;
}
export function maintain(s: GameState) {
  addCash(s, -MAINT, 'bakim', 'Ek sahaların bakımı');
  s.pitch.kompleks!.condition = clamp(s.pitch.kompleks!.condition + 40, 0, 100);
  log(s, 'Ek sahaların zemini tarandı, fileler değişti.', 'info');
}

/** Ek sahaların bu akşamki doluluğu: ana saha ne kadar doluysa o kadar taşar */
export function occupancy(s: GameState, kind: 'acik' | 'kapali') {
  const k = kompleks(s);
  const eve = s.pitch.slots.filter((x) => x.hour >= 19);
  const full = eve.filter((x) => x.status === 'oynandi' || x.status === 'oynaniyor' || x.status === 'rezerve').length / Math.max(1, eve.length);
  let occ = (0.2 + 0.75 * full) * (0.5 + k.condition / 200) * (0.85 + 0.15 * WEEKDAY_DEMAND[weekday(s.day)]);
  const mv = mevsimOf(s);
  if (kind === 'acik') {
    if (s.pitch.rainTonight) occ *= 0.3;
    if (mv === 'kis') occ *= 0.75;
    if (mv === 'yaz') occ *= 1.08;
  } else {
    if (mv === 'kis' || s.pitch.rainTonight) occ *= 1.2;
  }
  return clamp(occ, 0.05, 1);
}

/** Gece: ek sahaların akşamı özetlenir (ana sahanın kapanışından önce çağrılır) */
export function kompleksDailyClose(s: GameState) {
  buildProgress(s);
  // ikinci saha kurulabilir olduğu gece dayı haber verir (bir kez)
  if (!level(s) && !building(s) && !kompleksLocked(s) && !s.cooldowns.f_kompleks_haber) {
    s.cooldowns.f_kompleks_haber = 1;
    const n = LEVELS[0];
    queueEvent(s, 'kompleks_haber', { cost: n.cost, down: downPayment(n), inst: installment(n) });
  }
  const k = s.pitch.kompleks;
  if (!k?.level) return;
  let matches = 0, income = 0;
  const kinds: ('acik' | 'kapali')[] = k.level >= 2 ? ['acik', 'kapali'] : ['acik'];
  for (const kind of kinds) {
    const m = Math.round(SLOTS * occupancy(s, kind) * randRange(s, 0.85, 1.1));
    matches += m;
    income += m * s.pitch.basePrice * (kind === 'kapali' ? 0.95 : 0.8) + m * 250;
  }
  const cost = 1500 * kinds.length + matches * 200;
  addCash(s, income, 'saha', `Ek sahalar: ${matches} maç`);
  addCash(s, -cost, 'fatura', 'Ek sahalar: elektrik, sahacı');
  k.lastMatches = matches;
  k.lastNet = Math.round(income - cost);
  k.condition = clamp(k.condition - (0.8 + matches * 0.3), 0, 100);
  if (k.condition < 35) log(s, `Ek sahalar bakımsız (%${Math.round(k.condition)}); takımlar ana sahayı istiyor.`, 'warn');
}

/** Net duruma katkı: yatırımın yarısı, bakıma göre */
export const kompleksValue = (s: GameState) => {
  const k = s.pitch.kompleks;
  return k?.level ? k.invested * 0.5 * (0.6 + k.condition / 250) : 0;
};
