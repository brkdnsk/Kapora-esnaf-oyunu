/**
 * Sponsorlar: mahalle firmaları sahanın pankartına (ve kulüp varsa formaya) logo koymak için teklif getirir.
 * Oyuncu teklifler arasından seçer. Şartlı teklif daha çok öder; şart bozulursa sponsor çekilir.
 * Teklifler hash ile üretilir: oyunun RNG akışını değiştirmez.
 */
import { money } from '../format';
import { addCash, adjTrust, log } from '../helpers';
import type { GameState } from '../types';
import { quality } from './pitch';

export type SponsorSlot = 'pankart' | 'forma';
export type SponsorCond = 'yok' | 'memnuniyet' | 'kalite' | 'guven';
export interface SponsorDeal { id: string; slot: SponsorSlot; firm: string; daily: number; days: number; cond: SponsorCond; min: number; until?: number; offerUntil?: number }
export interface SponsorState { offers: SponsorDeal[]; active: SponsorDeal[]; seq: number; total: number }

export const SPONSOR_DAY = 4;
const FIRMS: Record<SponsorSlot, string[]> = {
  pankart: ['Hüsnü Market', 'Yıldız Fırını', 'Kardeşler Oto Yıkama', 'Çınar Eczanesi', 'Lezzet Döner', 'Mahalle Kırtasiye', 'Demir Nalbur', 'Sahil Kuruyemiş', 'Güven Emlak', 'Bereket Kasabı'],
  forma: ['Anadolu Sigorta Acentesi', 'Kent Optik', 'Hızlı Kargo', 'Boğaz Su', 'Mavi İnşaat', 'Doğan Elektrik', 'Ekspres Lojistik', 'Çarşı Kuyumcusu'],
};
export const COND_TEXT: Record<SponsorCond, string> = { yok: 'Şartsız', memnuniyet: 'Memnuniyet', kalite: 'Saha kalitesi', guven: 'Esnaf güveni' };

const hash = (n: number) => {
  let x = n | 0;
  x = Math.imul(x ^ (x >>> 16), 0x45d9f3b);
  x = Math.imul(x ^ (x >>> 16), 0x45d9f3b);
  return ((x ^ (x >>> 16)) >>> 0) / 4294967296;
};

export function sp(s: GameState): SponsorState {
  s.sponsor ??= { offers: [], active: [], seq: 0, total: 0 };
  return s.sponsor;
}
export const activeOf = (s: GameState, slot: SponsorSlot) => s.sponsor?.active.find((d) => d.slot === slot);
export const offersOf = (s: GameState, slot: SponsorSlot) => (s.sponsor?.offers ?? []).filter((d) => d.slot === slot);

/** Şartın şu anki değeri */
export function condValue(s: GameState, c: SponsorCond) {
  return c === 'memnuniyet' ? s.satisfaction : c === 'kalite' ? quality(s) : c === 'guven' ? s.trust : 100;
}

/** Sahanın değeri büyüdükçe teklifler büyür */
function baseDaily(s: GameState, slot: SponsorSlot) {
  if (slot === 'forma') return 500 + (s.club?.tier ?? 1) * 450;
  return 220 + quality(s) * 5 + (s.lig?.history.length ?? 0) * 60 + (s.pitch.extras?.tribun?.level ?? 0) * 150;
}

function makeOffers(s: GameState, slot: SponsorSlot) {
  const S = sp(s);
  const names = FIRMS[slot];
  const out: SponsorDeal[] = [];
  const conds: SponsorCond[] = ['memnuniyet', 'kalite', 'guven'];
  for (let i = 0; i < 2; i++) {
    const r = hash(s.seed * 977 + s.day * 131 + i * 17 + (slot === 'forma' ? 5 : 0));
    const firm = names[Math.floor(r * names.length)] ?? names[0];
    const safe = i === 0;
    const cond: SponsorCond = safe ? 'yok' : conds[Math.floor(hash(s.day * 31 + s.seed) * conds.length)];
    const cur = condValue(s, cond);
    // şartlı teklif: şu anki değerin biraz altını ister, %45 daha çok öder
    const min = safe ? 0 : Math.max(30, Math.min(75, Math.round((cur - 6) / 5) * 5));
    const daily = Math.round((baseDaily(s, slot) * (safe ? 1 : 1.45) * (0.9 + r * 0.25)) / 10) * 10;
    const days = safe ? 14 : 21;
    if (out.some((o) => o.firm === firm)) continue;
    out.push({ id: `sp${++S.seq}`, slot, firm, daily, days, cond, min, offerUntil: s.day + 2 });
  }
  return out;
}

/** Sabah: biten teklifler düşer; boş yuva için ara sıra yeni teklifler */
export function sponsorMorning(s: GameState) {
  if (s.day < SPONSOR_DAY) return;
  const S = sp(s);
  S.offers = S.offers.filter((o) => (o.offerUntil ?? 0) >= s.day);
  for (const slot of ['pankart', 'forma'] as SponsorSlot[]) {
    if (slot === 'forma' && !s.club) continue;
    if (activeOf(s, slot) || offersOf(s, slot).length) continue;
    // ilk teklif hemen gelir; sonrası ortalama 3 günde bir
    const first = S.total === 0 && slot === 'pankart';
    if (!first && hash(s.seed * 53 + s.day * 7 + (slot === 'forma' ? 1 : 0)) > 0.33) continue;
    const fresh = makeOffers(s, slot);
    S.offers.push(...fresh);
    log(s, `${slot === 'pankart' ? 'Pankart' : 'Forma'} için sponsor teklifi geldi: ${fresh.map((o) => o.firm).join(', ')}. İşler sekmesinde.`, 'good');
  }
}

export function canAccept(s: GameState, id: string): string | null {
  const o = s.sponsor?.offers.find((x) => x.id === id);
  if (!o) return 'Teklif yok';
  if (activeOf(s, o.slot)) return 'Bu yerde zaten sponsor var';
  if (o.cond !== 'yok' && condValue(s, o.cond) < o.min) return `${COND_TEXT[o.cond]} ${o.min} olmalı`;
  return null;
}

export function accept(s: GameState, id: string) {
  const S = sp(s);
  const o = S.offers.find((x) => x.id === id)!;
  S.offers = S.offers.filter((x) => x.slot !== o.slot);
  S.active.push({ ...o, until: s.day + o.days - 1, offerUntil: undefined });
  S.total++;
  log(s, `${o.firm} ile anlaştın: ${o.days} gün boyunca günde ${money(o.daily)}. Logo ${o.slot === 'pankart' ? 'pankarta' : 'formalara'} asıldı.`, 'good');
}

export function decline(s: GameState, id: string) {
  const S = sp(s);
  S.offers = S.offers.filter((x) => x.id !== id);
}

/** Gece: ödeme, şart kontrolü, süre */
export function sponsorDailyClose(s: GameState) {
  const S = s.sponsor;
  if (!S) return;
  for (const d of [...S.active]) {
    if (d.cond !== 'yok' && condValue(s, d.cond) < d.min) {
      S.active = S.active.filter((x) => x !== d);
      adjTrust(s, -2);
      log(s, `${d.firm} sponsorluktan çekildi: ${COND_TEXT[d.cond].toLocaleLowerCase('tr-TR')} ${d.min} altına düştü. Logo indirildi.`, 'bad');
      continue;
    }
    addCash(s, d.daily, 'yan_gelir', `Sponsor: ${d.firm} (${d.slot})`);
    if ((d.until ?? 0) <= s.day) {
      S.active = S.active.filter((x) => x !== d);
      // memnun sponsor yenilemek ister: biraz daha fazlasıyla
      const again: SponsorDeal = { ...d, id: `sp${++S.seq}`, daily: Math.round((d.daily * 1.1) / 10) * 10, until: undefined, offerUntil: s.day + 2 };
      S.offers = S.offers.filter((x) => x.slot !== d.slot);
      S.offers.push(again);
      log(s, `${d.firm} sözleşmesi bitti; yenilemek istiyor: günde ${money(again.daily)}.`, 'good');
    }
  }
}
