import { DAY_END, START_WEEKDAY } from './constants';
import type { GameState, Tone, TxCategory } from './types';

export const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

export function addCash(s: GameState, amount: number, category: TxCategory, text: string) {
  amount = Math.round(amount);
  if (amount === 0) return;
  s.cash += amount;
  s.ledger.tx.push({ day: s.day, minute: s.minute, amount, category, text });
}

export function log(s: GameState, text: string, tone: Tone = 'info') {
  s.log.push({ day: s.day, minute: s.minute, text, tone });
  if (s.log.length > 120) s.log.splice(0, s.log.length - 120);
}

/** Yeni Bulvar'da (semt kuralı) güven değişimi 1,5 kat */
export const adjTrust = (s: GameState, d: number) => (s.trust = clamp(s.trust + d * (s.district === 'bulvar' ? 1.5 : 1), 0, 100));
export const adjSat = (s: GameState, d: number) => (s.satisfaction = clamp(s.satisfaction + d, 0, 100));

/** Sahanın adı: harf, rakam ve boşluk; en çok 22 karakter */
export const cleanName = (v: string) => v.replace(/[^\p{L}\p{N} '.&-]/gu, '').replace(/\s+/g, ' ').trimStart().slice(0, 22);
export const sahaAdi = (s: GameState) => s.sahaAdi?.trim() || 'Mahallenin Sahası';

export const uid = (s: GameState, prefix: string) => `${prefix}${++s.uidCounter}`;

export function queueEvent(s: GameState, defId: string, ctx: Record<string, any> = {}) {
  s.eventQueue.push({ uid: uid(s, 'ev'), defId, ctx });
}

/** Kart açılmadan önce kuyruğa bakan kanca (kart diyeti: otomatik kurallar, bkz. events.ts) */
let preQueue: ((s: GameState) => void) | null = null;
export const setPreQueue = (f: (s: GameState) => void) => { preQueue = f; };

/** Bekletilmeden açılan kartlar: oyunun gidişini hemen değiştirenler */
const URGENT = new Set(['senet_odenemedi', 'kulup_devre', 'kulup_penalti', 'kulup_olay', 'kulup_an', 'kulup_frikik']);
/** Bir kart kapandıktan sonra sıradaki için bekleme (oyun dakikası) */
export const CARD_REST = 30;

/** Sıradaki kartı aç. Kart kapanınca biraz mola verilir ki kartlar üst üste gelmesin;
 *  acil kartlar, oyuncunun kendi seçiminin doğrudan sonucu (force) ve gün sonu molayı beklemez. */
export function pullQueue(s: GameState, force = false) {
  preQueue?.(s);
  if (s.activeEvent || s.negotiation || !s.eventQueue.length) return;
  const resting = (s.cardRest ?? 0) > s.day * 1440 + s.minute;
  if (resting && !force && !s.closing && s.minute < DAY_END - CARD_REST && !URGENT.has(s.eventQueue[0].defId)) return;
  s.activeEvent = s.eventQueue.shift()!;
  // günlük kart sayacı: maç içi, senet ve günün kararı sayılmaz (karar, para getiren kartların yerini yemesin)
  if (s.rhythm && !URGENT.has(s.activeEvent.defId) && s.activeEvent.defId !== 'gunun_karari') {
    if (s.rhythm.cardsDay !== s.day) { s.rhythm.cardsDay = s.day; s.rhythm.cards = 0; }
    s.rhythm.cards = (s.rhythm.cards ?? 0) + 1;
  }
}

export const weekday = (day: number) => (day - 1 + START_WEEKDAY) % 7;
