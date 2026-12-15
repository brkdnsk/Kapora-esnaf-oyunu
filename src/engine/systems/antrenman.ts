/**
 * Antrenman ve potansiyel: genç oyuncunun önü açık, yaşlı oyuncu neyse odur.
 * - Günde sınırlı özel antrenman hakkı (fizyoterapi odası +1), oyuncu başına günde bir.
 * - Güç potansiyelde durur; güç arttıkça maaş da artar. Al-yetiştir-sat kâr bırakır ama
 *   günlük hak, potansiyel tavanı ve maaş sınırı yüzünden para makinesine dönmez.
 */
import { addCash, clamp, log } from '../helpers';
import type { Club, GameState, Player } from '../types';
import { lv } from './tesis';

export const POWER_MAX = 95;
/** Yaşa göre gelişme payı; r 0..1 */
export function potRoom(age: number, r: number) {
  if (age <= 20) return 8 + r * 12;
  if (age <= 23) return 4 + r * 10;
  if (age <= 27) return 1 + r * 6;
  if (age <= 30) return r * 2;
  return 0;
}
const hash01 = (t: string) => {
  let h = 2166136261;
  for (const ch of t) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  return ((h >>> 0) % 1000) / 1000;
};
/** Potansiyel; eski kayıtlardaki oyuncuda kimliğinden türetilir, hep aynı çıkar */
export const potOf = (p: Player) => Math.max(p.power, p.pot ?? Math.round(Math.min(POWER_MAX, p.power + potRoom(p.age, hash01(p.id + p.name)))));
export const ensurePot = (c: Club) => { for (const p of [...c.players, ...c.market]) p.pot ??= potOf(p); };

export const wageFor = (power: number) => Math.round((60 + power * power * 0.12) / 10) * 10;

export const trainSlots = (s: GameState) => 2 + (lv(s, 'fizyo') > 0 ? 1 : 0);
export const trainUsed = (s: GameState) => (s.club?.train?.day === s.day ? s.club.train.n : 0);
export const trainLeft = (s: GameState) => Math.max(0, trainSlots(s) - trainUsed(s));
export const trainCost = (p: Player) => Math.round((p.power * 8) / 10) * 10;
/** Bir antrenmanın kazandırdığı güç: genç hızlı öğrenir */
export const trainGain = (p: Player) => (p.age <= 20 ? 1 : p.age <= 23 ? 0.8 : p.age <= 27 ? 0.5 : 0.3);

export function canTrain(s: GameState, id: string): string | null {
  const p = s.club?.players.find((x) => x.id === id);
  if (!p) return 'Oyuncu yok';
  if (p.loanUntil) return 'Kiralık oyuncuyu kendi kulübü yetiştirir';
  if (p.injured > 0) return `Sakat, ${p.injured} gün yok`;
  if (p.power >= potOf(p)) return 'Potansiyeline ulaştı';
  if (p.trained === s.day) return 'Bugün çalıştı, yarın tekrar';
  if (trainLeft(s) <= 0) return 'Bugünkü antrenman hakkı bitti';
  if (s.cash < trainCost(p)) return 'Kasada yeterli para yok';
  return null;
}

/** Gelişim ekler; potansiyeli aşmaz. Kaç tam güç arttığını döndürür. */
export function develop(p: Player, gain: number) {
  const pot = potOf(p);
  p.pot = pot;
  if (p.power >= pot) return 0;
  const xp = (p.xp ?? 0) + gain;
  const up = Math.min(pot - p.power, Math.floor(xp + 1e-9));
  p.power += up;
  p.xp = p.power >= pot ? 0 : Math.max(0, xp - up);
  if (up) p.wage = Math.max(p.wage, wageFor(p.power));
  return up;
}

export function train(s: GameState, id: string) {
  const c = s.club!;
  const p = c.players.find((x) => x.id === id)!;
  addCash(s, -trainCost(p), 'kulup', `Özel antrenman: ${p.name}`);
  c.train = { day: s.day, n: trainUsed(s) + 1 };
  p.trained = s.day;
  p.mood = clamp(p.mood + 1, 10, 100);
  if (develop(p, trainGain(p))) log(s, p.power >= potOf(p) ? `${p.name} potansiyeline ulaştı: güç ${p.power}!` : `${p.name} gelişti: güç ${p.power}.`, 'good');
}
