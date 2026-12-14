/**
 * Futbol mini oyunları: her biri ekonomiye bağlı kısa beceri anları.
 * Penaltı gecesi (Cuma akşamı): giriş ücreti + kantin + memnuniyet.
 * Skoru arayüz hesaplar; motor sınırlar ve ödülü yazar.
 */
import { money } from '../format';
import { addCash, adjSat, adjTrust, log, weekday } from '../helpers';
import type { GameState } from '../types';
import { gainXp, rankIndex } from './career';
import { season } from './finance';

export type MiniId = 'penalti';
export interface MiniDef { id: MiniId; title: string; max: number; when: string }
export const MINI: Record<MiniId, MiniDef> = {
  penalti: { id: 'penalti', title: 'Penaltı gecesi', max: 5, when: 'Cuma 20:00–23:30' },
};

function mini(s: GameState) {
  s.mini ??= { last: {} };
  return s.mini;
}
const lastOf = (s: GameState, id: MiniId) => s.mini?.last[id] ?? -99;

/** Penaltı gecesine gelen genç sayısı: memnuniyet ve ünle büyür */
export const penaltiGuests = (s: GameState) => Math.round(8 + s.satisfaction / 8 + Math.min(6, rankIndex(s) * 1.5));
export const penaltiFee = (s: GameState) => Math.round((200 * (1 + 0.15 * (Math.min(8, season(s)) - 1))) / 10) * 10;
export const PENALTI_PRIZE = 1500;

/** Oynanabilir mi; değilse neden */
export function canMini(s: GameState, id: MiniId): string | null {
  if (s.phase !== 'playing' || s.activeEvent || s.negotiation) return 'Şu an olmaz';
  if (id === 'penalti') {
    if (weekday(s.day) !== 4) return 'Yalnız Cuma akşamı';
    if (s.minute < 20 * 60 || s.minute > 23 * 60 + 30) return 'Cuma 20:00–23:30';
    if (lastOf(s, id) === s.day) return 'Bu Cuma oynandı';
  }
  return null;
}

/** Oyun bitti: skoru motora yaz, ödülü ver. Dönen değer kasaya giren net */
export function playMini(s: GameState, id: MiniId, score: number): number {
  const m = mini(s);
  m.last[id] = s.day;
  const sc = Math.max(0, Math.min(MINI[id].max, Math.floor(score)));
  if (id === 'penalti') {
    const guests = penaltiGuests(s);
    const gate = guests * penaltiFee(s);
    const kantin = sc * 400 + guests * 60;
    const net = gate + kantin - PENALTI_PRIZE;
    addCash(s, gate, 'saha', `Penaltı gecesi · ${guests} kişi giriş`);
    addCash(s, kantin, 'kantin', 'Penaltı gecesi kantini');
    addCash(s, -PENALTI_PRIZE, 'diger', 'Penaltı gecesi ödülü');
    adjSat(s, sc * 0.6);
    if (sc === 5) adjTrust(s, 1);
    gainXp(s, 6 + sc * 3);
    log(s, `Penaltı gecesi: ${guests} kişi geldi, sen ${sc}/5 attın. ${sc >= 4 ? 'Mahalle seni konuşuyor! ' : ''}Net ${money(net)}.`, sc >= 3 ? 'good' : 'info');
    return net;
  }
  return 0;
}
