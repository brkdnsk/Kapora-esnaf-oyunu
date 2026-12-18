/**
 * Sadık takım aboneliği: sahaya üç kez gelen mahalle takımı müdavim olur ve
 * her hafta aynı gün ve saat için abonelik ister. Kabul edilirse o saat her hafta
 * sabit fiyatla dolu gelir; reddedilirse ya da saati kaçırılırsa takımın sadakati düşer.
 * Ana RNG'ye dokunmaz: gün ve saat seçimi yerel hash ile yapılır.
 */
import { WEEKDAYS } from '../constants';
import { hourLabel, money, round } from '../format';
import { clamp, log, weekday } from '../helpers';
import type { GameState, PitchSlot, Team } from '../types';

/** Kaç maçtan sonra müdavim sayılır */
export const ABONE_AFTER = 3;
/** Reddedilen takım kaç maç sonra yeniden sorar */
export const ABONE_RETRY = 3;
/** En çok kaç abone takım */
export const ABONE_MAX = 9;
/** Reddetmenin ve saati kaçırmanın sadakat bedeli */
export const RED_HIT = 10;
export const MISS_HIT = 12;
/** İki abonelik isteği arasında en az gün (kart diyeti: üst üste gelmesin) */
export const ASK_GAP = 3;
/** Abonelik fiyatı: esnaf indirimi */
export const ABONE_DISCOUNT = 0.9;
/** İndirimsiz teklifi kabul etmesi için gereken sadakat */
export const FULL_PRICE_SAT = 60;
export const CARD = 'sabit_takim_teklifi';

function hash(a: number, b: number) {
  let h = (a ^ 0x2545f491) + b * 0x9e3779b1;
  h = Math.imul(h ^ (h >>> 16), 0x7feb352d);
  h = Math.imul(h ^ (h >>> 15), 0x846ca68b);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

export const subscribers = (s: GameState) => s.pitch.teams.filter((t) => t.active && t.regular);

const pending = (s: GameState, id: string) =>
  !!s.followups?.some((f) => f.defId === CARD && f.ctx.id === id) ||
  s.eventQueue.some((e) => e.defId === CARD && e.ctx.id === id) ||
  (s.activeEvent?.defId === CARD && s.activeEvent.ctx.id === id);

/** Bu gün ve saatte başka abone ya da kurumsal kontrat var mı */
export function taken(s: GameState, wd: number, hour: number) {
  if (subscribers(s).some((t) => t.weekday === wd && t.hour === hour)) return true;
  return (s.contracts ?? []).some((c) => c.kind === 'saat' && c.status === 'aktif' && c.wd === wd && c.hour === hour);
}

/** Takıma uygun gün/saat: önce bugün oynadığı gün ve saat, olmazsa akşamın başka bir saati */
export function pickSlot(s: GameState, t: Team, hour: number): { wd: number; hour: number } | null {
  const wd0 = weekday(s.day);
  const hours = [hour, 21, 20, 22, 19].filter((h, i, a) => h >= 19 && h <= 22 && a.indexOf(h) === i);
  const start = Math.floor(hash(s.seed + t.id.length * 31, s.day + (t.played ?? 0)) * 7);
  const days = [wd0, ...Array.from({ length: 7 }, (_, i) => (start + i) % 7).filter((d) => d !== wd0)];
  for (const wd of days) for (const h of hours) if (!taken(s, wd, h)) return { wd, hour: h };
  return null;
}

/** Maç sonu: üçüncü maçını oynayan takım ertesi gün abonelik ister */
export function afterMatch(s: GameState, t: Team, slot: PitchSlot) {
  if (t.regular || !t.active || slot.lig !== undefined) return;
  if ((t.played ?? 0) < (t.askAt ?? ABONE_AFTER)) return;
  if (t.satisfaction < 30 || subscribers(s).length >= ABONE_MAX || pending(s, t.id)) return;
  // başka takımın isteği sırada ya da yakın zamanda soruldu: bu takım bir sonraki maçında sorar
  if ((s.cooldowns.abone_ask ?? 0) > s.day || s.followups?.some((f) => f.defId === CARD)) return;
  const at = pickSlot(s, t, slot.hour);
  if (!at) return;
  t.askAt = (t.played ?? 0) + ABONE_RETRY;
  s.cooldowns.abone_ask = s.day + 1 + ASK_GAP;
  s.followups ??= [];
  s.followups.push({ day: s.day + 1, defId: CARD, ctx: { id: t.id, name: t.name, captain: t.captain, reliability: t.reliability, wd: at.wd, hour: at.hour, played: t.played } });
}

export const subPrice = (s: GameState) => round(s.pitch.basePrice * ABONE_DISCOUNT, 100);

/** Aboneliği başlat */
export function subscribe(s: GameState, id: string, wd: number, hour: number, price: number, rel: number) {
  const t = s.pitch.teams.find((x) => x.id === id);
  if (!t) return false;
  if (taken(s, wd, hour)) {
    log(s, `${WEEKDAYS[wd]} ${hourLabel(hour)} bu arada doldu; ${t.name} başka bir zaman soracak.`, 'warn');
    t.askAt = (t.played ?? 0) + 1;
    return false;
  }
  Object.assign(t, { regular: true, weekday: wd, hour, price, reliability: Math.min(0.97, rel), satisfaction: Math.max(t.satisfaction, 60), since: s.day, missed: 0 });
  log(s, `${t.name} artık abone: her ${WEEKDAYS[wd]} ${hourLabel(hour)}, ${money(price)}.`, 'good');
  return true;
}

/** Abonelik isteğini geri çevirmek */
export function refuse(s: GameState, id: string, text?: string) {
  const t = s.pitch.teams.find((x) => x.id === id);
  if (!t) return;
  t.satisfaction = clamp(t.satisfaction - RED_HIT, 0, 100);
  log(s, text ?? `${t.name} abonelik istedi, geri çevirdin. Kaptan ${t.captain} bozuldu (sadakat −${RED_HIT}).`, 'warn');
}

/** Abone takımın saati bizim yüzümüzden kaçtı: sadakat düşer, üst üste olursa abonelik biter */
export function missed(s: GameState, t: Team, why: string) {
  if (!t.regular || !t.active) return;
  t.satisfaction = clamp(t.satisfaction - MISS_HIT, 0, 100);
  t.missed = (t.missed ?? 0) + 1;
  if (t.missed >= 2 || t.satisfaction < 25) {
    t.regular = false;
    t.weekday = -1;
    t.missed = 0;
    t.askAt = (t.played ?? 0) + ABONE_RETRY * 2;
    log(s, `${t.name} aboneliği bıraktı: "Saatimize sahip çıkmadın abi." (${why})`, 'bad');
    return;
  }
  log(s, `${t.name} saatini kaçırdı: ${why}. Kaptan ${t.captain} kırgın (sadakat −${MISS_HIT}).`, 'bad');
}

/** Bir olay abone takımın bugünkü maçını bizim kararımızla düşürdüyse çağrılır */
export function dropped(s: GameState, slot: PitchSlot, why: string) {
  if (!slot.regular || !slot.teamId) return;
  const t = s.pitch.teams.find((x) => x.id === slot.teamId);
  if (t) missed(s, t, why);
}

/** Sabah: abone takım saatini bulamadıysa (saat kapalı ya da dolu) kaçırılmış sayılır */
export function morningCheck(s: GameState) {
  const wd = weekday(s.day);
  for (const t of subscribers(s)) {
    if (t.weekday !== wd) continue;
    const sl = s.pitch.slots.find((x) => x.hour === t.hour);
    if (sl?.teamId === t.id) continue;
    missed(s, t, sl ? `${hourLabel(t.hour)} başkasına verilmiş` : `${hourLabel(t.hour)} bugün kapalı`);
  }
}

/** Oynanan abone maçı: üst üste kaçırma sayacı sıfırlanır */
export function played(t: Team | undefined) {
  if (t?.regular && t.missed) t.missed = 0;
}

/** Abonelikten çıkarmak (oyuncunun kararı) */
export function cancel(s: GameState, id: string) {
  const t = s.pitch.teams.find((x) => x.id === id);
  if (!t || !t.regular) return false;
  t.regular = false;
  t.weekday = -1;
  t.satisfaction = clamp(t.satisfaction - RED_HIT, 0, 100);
  t.askAt = (t.played ?? 0) + ABONE_RETRY * 2;
  log(s, `${t.name} ile aboneliği bitirdin. Saat yeniden boşta.`, 'warn');
  return true;
}
