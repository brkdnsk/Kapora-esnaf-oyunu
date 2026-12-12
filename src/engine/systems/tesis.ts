/**
 * Tesis ağacı: sonradan kilidi açılıp satın alınan ek tesisler (çit, duş, kamera, ses,
 * otopark, çatı, ısıtma, tribün, futbol okulu, fizyoterapi). Her biri 3 seviye,
 * kendi yıpranması ve bakımı var; etkileri talebe, kaliteye, kantine ve olay kartlarına yansır.
 */
import { money } from '../format';
import { addCash, adjSat, clamp, log } from '../helpers';
import type { ExtraKey, Facility, GameState } from '../types';
import { rankIndex, RANKS } from './career';

export interface ExtraDef {
  key: ExtraKey;
  name: string;
  /** Kısa etki özeti, seviye başına */
  effect: string;
  /** Kilit: rütbe sırası (0 Çırak, 1 Kalfa, 2 Usta, 3 Esnaf, 4 Esnaf ağası) ve ön koşul */
  rank: number;
  needs?: ExtraKey;
  costs: [number, number, number];
  maint: number;
  /** maç başı yıpranma */
  wear: number;
}

export const EXTRAS: Record<ExtraKey, ExtraDef> = {
  cit: { key: 'cit', name: 'Çit ve file', effect: 'Top komşuya kaçmaz, cam kırılmaz. Sv.2 file yırtılmasını da bitirir.', rank: 1, costs: [18000, 30000, 50000], maint: 1500, wear: 0.5 },
  dus: { key: 'dus', name: 'Duş ve sıcak su', effect: 'Maç sonu sıcak duş: kalite ve memnuniyet artar.', rank: 1, costs: [24000, 40000, 65000], maint: 2000, wear: 0.9 },
  kamera: { key: 'kamera', name: 'Güvenlik kamerası', effect: 'Kayıp eşya ve kavga dertleri azalır. Sv.2 tamamen biter.', rank: 1, costs: [15000, 28000, 45000], maint: 1200, wear: 0.3 },
  ses: { key: 'ses', name: 'Ses sistemi', effect: 'Maç müziği ve anons: kantin cirosu ve memnuniyet artar.', rank: 2, costs: [20000, 35000, 55000], maint: 1500, wear: 0.4 },
  otopark: { key: 'otopark', name: 'Otopark', effect: 'Park derdi biter, akşam talebi artar.', rank: 2, costs: [45000, 70000, 110000], maint: 2500, wear: 0.3 },
  cati: { key: 'cati', name: 'Kapalı çatı', effect: 'Yağmurda maç iptali olmaz, saha her havada dolu.', rank: 2, costs: [120000, 180000, 260000], maint: 5000, wear: 0.25 },
  isitma: { key: 'isitma', name: 'Isıtma', effect: 'Soğuk akşamlarda ve gece yarısı maçlarında talep düşmez.', rank: 2, needs: 'cati', costs: [40000, 65000, 95000], maint: 3000, wear: 0.5 },
  tribun: { key: 'tribun', name: 'Tribün', effect: 'Seyirci gelir: bilet ve kantin cirosu katlanır. Turnuva düzenlenebilir.', rank: 3, costs: [90000, 150000, 240000], maint: 4500, wear: 0.4 },
  okul: { key: 'okul', name: 'Futbol okulu', effect: 'Hafta içi 16:00–18:00 çocuk antrenmanı: boş saatlerden aidat geliri.', rank: 3, costs: [35000, 55000, 85000], maint: 2500, wear: 0.6 },
  fizyo: { key: 'fizyo', name: 'Fizyoterapi odası', effect: 'Sakatlıklar hafifler; kendi takımın olunca oyuncular çabuk iyileşir.', rank: 4, costs: [60000, 95000, 140000], maint: 3500, wear: 0.3 },
};
export const EXTRA_KEYS = Object.keys(EXTRAS) as ExtraKey[];
export const MAX_EXTRA = 3;

export const extraOf = (s: GameState, k: ExtraKey): Facility | undefined => s.pitch.extras?.[k];
export const lv = (s: GameState, k: ExtraKey) => extraOf(s, k)?.level ?? 0;
/** Bakıma bağlı etkin seviye: bakımsız tesis yarım çalışır */
export function eff(s: GameState, k: ExtraKey) {
  const f = extraOf(s, k);
  if (!f) return 0;
  return f.level * (f.condition >= 40 ? 1 : 0.5);
}

export function lockedReason(s: GameState, k: ExtraKey): string | null {
  const d = EXTRAS[k];
  if (rankIndex(s) < d.rank) return `${RANKS[d.rank].name} rütbesinde açılır`;
  if (d.needs && lv(s, d.needs) === 0) return `Önce ${EXTRAS[d.needs].name.toLowerCase()}`;
  return null;
}

export const nextCost = (s: GameState, k: ExtraKey) => EXTRAS[k].costs[Math.min(2, lv(s, k))];

export function canBuyExtra(s: GameState, k: ExtraKey): string | null {
  const l = lockedReason(s, k);
  if (l) return l;
  if (lv(s, k) >= MAX_EXTRA) return 'En üst seviye';
  if (s.cash < nextCost(s, k)) return 'Kasada yeterli para yok';
  return null;
}

export function buyExtra(s: GameState, k: ExtraKey) {
  const c = nextCost(s, k);
  const d = EXTRAS[k];
  s.pitch.extras ??= {};
  const f = s.pitch.extras[k];
  addCash(s, -c, 'yatirim_tesis', f ? `${d.name} Sv.${f.level + 1}` : d.name);
  if (f) { f.level += 1; f.condition = 100; } else s.pitch.extras[k] = { level: 1, condition: 100 };
  adjSat(s, 3);
  log(s, f ? `${d.name} ${f.level}. seviyeye çıktı.` : `Yeni tesis: ${d.name} açıldı!`, 'good');
}

export function maintAllCost(s: GameState) {
  let c = 0;
  for (const k of EXTRA_KEYS) {
    const f = extraOf(s, k);
    if (f && f.condition < 90) c += EXTRAS[k].maint;
  }
  return c;
}
export function canMaintainExtras(s: GameState): string | null {
  const c = maintAllCost(s);
  if (!c) return 'Hepsi iyi durumda';
  if (s.cash < c) return 'Kasada yeterli para yok';
  return null;
}
export function maintainExtras(s: GameState) {
  const c = maintAllCost(s);
  addCash(s, -c, 'bakim', 'Tesislerin bakımı');
  for (const k of EXTRA_KEYS) {
    const f = extraOf(s, k);
    if (f && f.condition < 90) f.condition = clamp(f.condition + 45, 0, 100);
  }
  log(s, `Tesislerin bakımı yapıldı (${money(c)}).`, 'info');
  return 60;
}

// ── etkiler ──
/** Kaliteye ek puan */
export const qualityBonus = (s: GameState) => eff(s, 'dus') * 3 + eff(s, 'ses') * 1.5 + eff(s, 'otopark') * 1 + eff(s, 'cati') * 2 + eff(s, 'tribun') * 1;
/** Talep çarpanı; isitma gece yarısı maçını kurtarır */
export function demandMul(s: GameState, hour: number) {
  let m = 1 + eff(s, 'otopark') * 0.06 + eff(s, 'cati') * 0.03 + eff(s, 'isitma') * 0.04;
  if (hour >= 23) m += eff(s, 'isitma') * 0.12;
  return m;
}
export const kantinMul = (s: GameState) => 1 + eff(s, 'ses') * 0.08 + eff(s, 'tribun') * 0.25;
/** Tribünden maç başı bilet geliri */
export const tribuneIncome = (s: GameState) => Math.round(eff(s, 'tribun') * 220);
export const injuryMul = (s: GameState) => Math.max(0.2, 1 - eff(s, 'fizyo') * 0.25);

/** Olay kartı engelleri: tesis varsa bu kartlar gelmez. RNG kullanmaz. */
const BLOCKS: Record<string, (s: GameState) => boolean> = {
  top_cama: (s) => lv(s, 'cit') >= 1,
  komsu_sikayet: (s) => lv(s, 'cit') >= 3,
  file_yirtildi: (s) => lv(s, 'cit') >= 2,
  yagmur: (s) => lv(s, 'cati') >= 1,
  kayip_esya: (s) => lv(s, 'kamera') >= 1,
  sahada_kavga: (s) => lv(s, 'kamera') >= 2,
  zemin_sikayeti: (s) => lv(s, 'dus') >= 2 && s.pitch.facilities.zemin.condition > 60,
};
export const eventBlocked = (s: GameState, id: string) => !!BLOCKS[id]?.(s);

export function extrasMatchWear(s: GameState) {
  for (const k of EXTRA_KEYS) {
    const f = extraOf(s, k);
    if (f) f.condition = clamp(f.condition - EXTRAS[k].wear, 0, 100);
  }
}

/** Gün sonu: yıpranma, elektrik-su gideri, tribün ve okulun sabit yükü */
export function extrasDailyClose(s: GameState) {
  let upkeep = 0;
  for (const k of EXTRA_KEYS) {
    const f = extraOf(s, k);
    if (!f) continue;
    f.condition = clamp(f.condition - 0.8, 0, 100);
    upkeep += EXTRAS[k].costs[0] * 0.006 * f.level;
  }
  if (upkeep > 0) addCash(s, -upkeep, 'fatura', 'Tesis giderleri (elektrik, su, sigorta)');
}

/** Net duruma katkı: ek tesislere yapılan yatırımın yarısı, bakıma göre */
export function extrasValue(s: GameState) {
  let v = 0;
  for (const k of EXTRA_KEYS) {
    const f = extraOf(s, k);
    if (!f) continue;
    const paid = EXTRAS[k].costs.slice(0, f.level).reduce((a, c) => a + c, 0);
    v += paid * 0.5 * (0.6 + f.condition / 250);
  }
  return v;
}
