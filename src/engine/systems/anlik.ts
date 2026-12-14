/**
 * Anlık işler: sahnede birkaç saniye beliren küçük fırsatlar. Oyuncu dokunursa ufak bir ödül alır.
 * Ne zaman çıkacağına arayüz karar verir; ödül burada, sabit ve günlük sınırlıdır (RNG kullanmaz).
 */
import { addCash, adjSat, adjTrust, clamp, log } from '../helpers';
import type { GameState } from '../types';

export type AnlikId = 'kantin' | 'top' | 'selam' | 'bahsis' | 'cay' | 'tas';
export interface AnlikDef { id: AnlikId; icon: string; text: string; done: string }

export const ANLIK: Record<AnlikId, AnlikDef> = {
  kantin: { id: 'kantin', icon: 'kantin', text: 'Kantinde kuyruk var!', done: 'Kuyruğa sen de girdin: +150 ₺' },
  top: { id: 'top', icon: 'top', text: 'Top tele takıldı', done: 'Topu indirdin, oyun durmadı: memnuniyet +1' },
  selam: { id: 'selam', icon: 'selam', text: 'Bakkal Hüsnü selam veriyor', done: 'Hal hatır sordun: güven +1' },
  bahsis: { id: 'bahsis', icon: 'bahsis', text: 'Kaptan bahşiş uzatıyor', done: 'Kaptan memnun: +100 ₺ bahşiş' },
  cay: { id: 'cay', icon: 'cay', text: 'Çaycı geçiyor', done: 'Ekibe çay ısmarladın: moral +4' },
  tas: { id: 'tas', icon: 'tas', text: 'Zeminde taş var', done: 'Taşları topladın: zemin +2' },
};

export const ANLIK_MAX = 8;

const playing = (s: GameState) => s.pitch.slots.some((x) => x.status === 'oynaniyor');

/** Şu an çıkabilecek anlık işler */
export function pool(s: GameState): AnlikId[] {
  if (s.phase !== 'playing' || left(s) <= 0) return [];
  const h = Math.floor(s.minute / 60);
  const out: AnlikId[] = ['selam', 'top'];
  if (h >= 9 && h < 18) out.push('tas', 'cay');
  if (playing(s)) out.push('kantin', 'bahsis', 'kantin');
  return out.filter((x) => !(x === 'tas' && s.pitch.facilities.zemin.condition > 97) && !(x === 'cay' && !s.staff.length));
}

export const used = (s: GameState) => (s.anlik?.day === s.day ? s.anlik.n : 0);
export const left = (s: GameState) => ANLIK_MAX - used(s);

export function take(s: GameState, id: AnlikId): string | null {
  if (s.phase !== 'playing' || left(s) <= 0) return 'Bugünlük bu kadar';
  s.anlik = { day: s.day, n: used(s) + 1 };
  if (id === 'kantin') addCash(s, 150, 'kantin', 'Kantin kuyruğuna yardım');
  else if (id === 'bahsis') addCash(s, 100, 'yan_gelir', 'Kaptandan bahşiş');
  else if (id === 'top') adjSat(s, 1);
  else if (id === 'selam') adjTrust(s, 1);
  else if (id === 'cay') {
    addCash(s, -30, 'diger', 'Ekibe çay');
    for (const x of s.staff) x.mood = clamp(x.mood + 4, 0, 100);
  } else if (id === 'tas') {
    const z = s.pitch.facilities.zemin;
    z.condition = clamp(z.condition + 2, 0, 100);
  }
  log(s, ANLIK[id].done, 'good');
  return null;
}
