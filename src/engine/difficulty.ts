import type { GameState } from './types';

export type Difficulty = 'kolay' | 'normal' | 'zor';

export interface DifficultyCfg {
  label: string;
  desc: string;
  startCash: number;
  debtMul: number; // senet tutarları çarpanı
  trust: number; // başlangıç esnaf güveni
  eventChance: number; // yarım saatte rastgele olay ihtimali
  bookingMul: number; // rezervasyon talebi
  buyerMul: number; // galeriye alıcı gelme sıklığı
}

export const DIFFICULTY: Record<Difficulty, DifficultyCfg> = {
  kolay: { label: 'Kolay', desc: 'Kasada daha çok para, senetler hafif, müşteri bol.', startCash: 32000, debtMul: 0.93, trust: 48, eventChance: 0.1, bookingMul: 1.1, buyerMul: 1.15 },
  normal: { label: 'Normal', desc: 'Dar nakit, sıkı senetler. Akıllı oynarsan çıkarsın.', startCash: 24000, debtMul: 1.035, trust: 42, eventChance: 0.11, bookingMul: 1, buyerMul: 1 },
  zor: { label: 'Zor', desc: 'Kasa neredeyse boş, senetler ağır, kriz eksik olmaz.', startCash: 16000, debtMul: 1.11, trust: 38, eventChance: 0.13, bookingMul: 0.94, buyerMul: 0.9 },
};

export const diff = (s: GameState) => DIFFICULTY[s.difficulty ?? 'normal'];
