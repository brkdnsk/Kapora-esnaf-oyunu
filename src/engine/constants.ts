import type { FacilityKey } from './types';

export const DAY_START = 8 * 60;
export const DAY_END = 24 * 60;
export const MATCH_HOURS = [19, 20, 21, 22, 23];
export const MAX_DAY = 30;
export const WEEKDAYS = ['Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi', 'Pazar'];
export const START_WEEKDAY = 3; // 1. gün Perşembe

export const BAL = {
  rent: 4000,
  lightCostPerMatch: 250,
  kantinPerMatch: [0, 1200, 1800, 2500], // seviye -> ortalama brüt ciro
  kantinCostRatio: 0.45,
  depositAmount: 500,
  bookingBaseChance: 0.085,
  quickSellRatio: 0.82,
  expertiseCost: 2500,
  expertiseMinutes: 120,
  carHoldingCost: 150,
  stockCommission: 0.002,
  goldSpread: 0.025,
  settlementDays: 2,
  stockOpen: 10 * 60,
  stockClose: 18 * 60,
  goldOpen: 9 * 60,
  goldClose: 20 * 60,
  randomEventChance: 0.11,
};

export const WEEKDAY_DEMAND = [1.0, 0.95, 1.05, 1.1, 1.5, 1.4, 1.2];
export const HOUR_DEMAND: Record<number, number> = { 16: 0.42, 17: 0.52, 18: 0.66, 19: 0.8, 20: 1.2, 21: 1.3, 22: 1.0, 23: 0.55 };

export const FACILITY_LABEL: Record<FacilityKey, string> = {
  zemin: 'Zemin',
  isik: 'Aydınlatma',
  soyunma: 'Soyunma odası',
  kantin: 'Kantin',
};

export const MAINTENANCE: Record<FacilityKey, { label: string; cost: number; gain: number; minutes: number }> = {
  zemin: { label: 'Fırçalama + granül', cost: 3500, gain: 25, minutes: 90 },
  isik: { label: 'Projektör bakımı', cost: 2600, gain: 30, minutes: 60 },
  soyunma: { label: 'Temizlik + tesisat', cost: 1900, gain: 30, minutes: 60 },
  kantin: { label: 'Toptancıdan stok', cost: 2400, gain: 35, minutes: 45 },
};

// seviye 1 -> 2 yükseltmeleri (büyüme)
export const UPGRADES: Record<FacilityKey, { label: string; cost: number; desc: string }> = {
  zemin: { label: 'Yeni suni çim', cost: 95000, desc: 'Zemin sıfırlanır, talep ve memnuniyet artar.' },
  isik: { label: 'LED projektör', cost: 42000, desc: 'Maç başı elektrik %40 düşer, saha daha cazip.' },
  soyunma: { label: 'Soyunma tadilatı', cost: 28000, desc: 'Denetim ve memnuniyet derdi azalır.' },
  kantin: { label: 'Kantin genişletme', cost: 22000, desc: 'Maç başı kantin cirosu artar.' },
};
