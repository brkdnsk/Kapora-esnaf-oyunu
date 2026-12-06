import { START_WEEKDAY } from './constants';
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

export const adjTrust = (s: GameState, d: number) => (s.trust = clamp(s.trust + d, 0, 100));
export const adjSat = (s: GameState, d: number) => (s.satisfaction = clamp(s.satisfaction + d, 0, 100));
export const adjStaff = (s: GameState, d: number) => (s.pitch.staffMood = clamp(s.pitch.staffMood + d, 0, 100));

export const uid = (s: GameState, prefix: string) => `${prefix}${++s.uidCounter}`;

export function queueEvent(s: GameState, defId: string, ctx: Record<string, any> = {}) {
  s.eventQueue.push({ uid: uid(s, 'ev'), defId, ctx });
}

export function pullQueue(s: GameState) {
  if (!s.activeEvent && !s.negotiation && s.eventQueue.length) s.activeEvent = s.eventQueue.shift()!;
}

export const weekday = (day: number) => (day - 1 + START_WEEKDAY) % 7;
