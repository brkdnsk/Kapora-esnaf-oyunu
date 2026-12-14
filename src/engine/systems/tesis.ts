/**
 * Tesis ağacı: sonradan kilidi açılıp satın alınan ek tesisler (çit, duş, kamera, ses,
 * otopark, çatı, ısıtma, tribün, futbol okulu, fizyoterapi). Her biri 3 seviye,
 * kendi yıpranması ve bakımı var; etkileri talebe, kaliteye, kantine ve olay kartlarına yansır.
 */
import { money } from '../format';
import { addCash, adjSat, clamp, log } from '../helpers';
import type { ExtraKey, Facility, GameState } from '../types';
import { rankIndex, RANKS } from './career';
import { onDuty } from './staff';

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
  /** Seviye başına maç başı hizmet geliri (havlu, park, video, anons) */
  perMatch?: number;
}

export const EXTRAS: Record<ExtraKey, ExtraDef> = {
  cit: { key: 'cit', name: 'Çit ve file', effect: 'Top komşuya kaçmaz, cam kırılmaz. Sv.2 file yırtılmasını da bitirir.', rank: 0, costs: [12000, 26000, 42000], maint: 1500, wear: 0.5 },
  dus: { key: 'dus', name: 'Duş ve sıcak su', effect: 'Maç sonu sıcak duş: kalite ve memnuniyet artar, havlu ücreti gelir.', rank: 0, costs: [16000, 32000, 52000], maint: 2000, wear: 0.9, perMatch: 70 },
  kamera: { key: 'kamera', name: 'Güvenlik kamerası', effect: 'Kayıp eşya ve kavga dertleri azalır; takımlara maç videosu satılır. Sv.2 dertleri bitirir.', rank: 0, costs: [12000, 24000, 40000], maint: 1200, wear: 0.3, perMatch: 80 },
  ses: { key: 'ses', name: 'Ses sistemi', effect: 'Maç müziği ve anons: kantin cirosu artar, anons sponsoru para öder.', rank: 1, costs: [16000, 30000, 48000], maint: 1500, wear: 0.4, perMatch: 60 },
  otopark: { key: 'otopark', name: 'Otopark', effect: 'Park derdi biter, talep artar, park ücreti gelir.', rank: 1, costs: [30000, 55000, 85000], maint: 2500, wear: 0.3, perMatch: 120 },
  cati: { key: 'cati', name: 'Kapalı çatı', effect: 'Yağmurda maç iptali olmaz, saha her havada dolu; kapalı saha farkı alınır.', rank: 2, costs: [80000, 130000, 190000], maint: 5000, wear: 0.25, perMatch: 150 },
  isitma: { key: 'isitma', name: 'Isıtma', effect: 'Soğuk akşamlarda ve gece yarısı maçlarında talep düşmez.', rank: 2, needs: 'cati', costs: [30000, 50000, 75000], maint: 3000, wear: 0.5 },
  tribun: { key: 'tribun', name: 'Tribün', effect: 'Seyirci gelir: bilet ve kantin cirosu katlanır. Turnuva düzenlenebilir.', rank: 2, costs: [70000, 120000, 190000], maint: 4500, wear: 0.4 },
  okul: { key: 'okul', name: 'Futbol okulu', effect: 'Hafta içi 16:00–17:00 çocuk antrenmanı: boş saatten aidat geliri.', rank: 2, costs: [30000, 48000, 72000], maint: 2500, wear: 0.6 },
  fizyo: { key: 'fizyo', name: 'Fizyoterapi odası', effect: 'Sakatlıklar hafifler, mahalleye masaj hizmeti satılır; kendi takımın çabuk iyileşir.', rank: 3, costs: [45000, 75000, 110000], maint: 3500, wear: 0.3 },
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
  let m = 1 + eff(s, 'otopark') * 0.06 + eff(s, 'cati') * 0.06 + eff(s, 'isitma') * 0.04;
  if (hour >= 23) m += eff(s, 'isitma') * 0.12;
  if (hour < 19) m += eff(s, 'cati') * 0.12; // güneşte de gölgede oynanır
  return m;
}
export const kantinMul = (s: GameState) => 1 + eff(s, 'ses') * 0.08 + eff(s, 'tribun') * 0.25;
/** Tribünden maç başı bilet geliri */
export const tribuneIncome = (s: GameState) => Math.round(eff(s, 'tribun') * 220);
/** Maç başı hizmet gelirleri: havlu, video, anons sponsoru, park */
export const serviceIncome = (s: GameState) => EXTRA_KEYS.reduce((a, k) => a + eff(s, k) * (EXTRAS[k].perMatch ?? 0), 0);
export const injuryMul = (s: GameState) => Math.max(0.2, 1 - eff(s, 'fizyo') * 0.25);

/** Olay kartı engelleri: tesis varsa bu kartlar gelmez. RNG kullanmaz. */
const BLOCKS: Record<string, (s: GameState) => boolean> = {
  top_cama: (s) => lv(s, 'cit') >= 1,
  komsu_sikayet: (s) => lv(s, 'cit') >= 3,
  file_yirtildi: (s) => lv(s, 'cit') >= 2,
  yagmur: (s) => lv(s, 'cati') >= 1,
  kayip_esya: (s) => lv(s, 'kamera') >= 1 || !!onDuty(s, 'bekci'),
  kayip_cuzdan: (s) => !!onDuty(s, 'bekci'),
  gece_bekci: (s) => !!onDuty(s, 'bekci'),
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
    upkeep += EXTRAS[k].costs[0] * 0.004 * (f.level - 1); // Sv.1'in sabit gideri yok
  }
  if (upkeep > 0) addCash(s, -upkeep, 'fatura', 'Tesis giderleri (elektrik, su, sigorta)');
  const masaj = Math.round(eff(s, 'fizyo') * 700);
  if (masaj > 0) addCash(s, masaj, 'saha', 'Fizyoterapi: mahalleye masaj seansları');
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

/**
 * Tesis panelindeki "günde yaklaşık" getiri: doğrudan gelirin kaba tahmini (günde ~4,5 maç).
 * Talep artışı ve açılan gündüz saatleri ayrıca yazılır; kesin hesap değil, yön gösterir.
 */
export function estDaily(s: GameState, k: ExtraKey, level: number): number {
  const m = 4.5;
  const d = EXTRAS[k];
  let v = (d.perMatch ?? 0) * m * level;
  if (k === 'tribun') v += 220 * m * level + 1800 * 0.25 * level * 0.8;
  if (k === 'ses') v += 1800 * 0.08 * level * 0.8;
  if (k === 'okul') v += Math.round((8 + level * 7) * 0.9) * 95 * 5 / 7;
  if (k === 'fizyo') v += 700 * level;
  if (k === 'isitma') v += 500 * level;
  if (k === 'otopark' || k === 'cati') v += 250 * level;
  const upkeep = d.costs[0] * 0.004 * Math.max(0, level - 1);
  return Math.round((v - upkeep) / 50) * 50;
}
