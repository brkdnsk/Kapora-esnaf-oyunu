/**
 * Mevsimler (panel kararı B9): her bölüm bir mevsim. 1. bölüm ilkbahar, 2. yaz, 3. sonbahar, 4. kış, sonra yeniden.
 * Mevsim akşam/gündüz talebini, kantini ve zemin aşınmasını değiştirir; kışın çatı ve ısıtma altın değerinde.
 */
import type { GameState } from '../types';
import { lv } from './tesis';

export type Mevsim = 'ilkbahar' | 'yaz' | 'sonbahar' | 'kis';
export const ORDER: Mevsim[] = ['ilkbahar', 'yaz', 'sonbahar', 'kis'];
export const MEVSIM: Record<Mevsim, { label: string; intro: string; tips: string[] }> = {
  ilkbahar: { label: 'İlkbahar', intro: 'İlkbahar: hava güzel, saha kendi hâlinde.', tips: ['Talep normal', 'Ara sıra sağanak'] },
  yaz: { label: 'Yaz', intro: 'Yaz geldi: akşamlar dolup taşar, gündüz sıcağında kimse top oynamaz. Kantinde soğuk içecek su gibi gider.', tips: ['Akşam talebi %15 fazla', 'Gündüz talebi %25 az', 'Kantin %20 fazla', 'Zemin daha çok aşınır'] },
  sonbahar: { label: 'Sonbahar', intro: 'Sonbahar: okullar açıldı, takımlar toparlandı; yağmur sık.', tips: ['Talep normal', 'Kantinde çay-tost %10 fazla'] },
  kis: { label: 'Kış', intro: 'Kış geldi: çatısız sahaya soğukta takım gelmez, kar yağarsa saha kapanır. Çatı ve ısıtma şimdi altın değerinde.', tips: ['Çatı yoksa talep %15 az', 'Isıtma her saati %8 artırır', 'Kar yağabilir', 'Kantinde çorba-çay %10 fazla'] },
};

export const mevsimOf = (s: GameState): Mevsim => ORDER[((s.season ?? 1) - 1) % 4];

export function demandMul(s: GameState, hour: number) {
  switch (mevsimOf(s)) {
    case 'yaz': return hour >= 19 ? 1.08 : 0.75;
    case 'kis': return (lv(s, 'cati') > 0 ? 1 : 0.85) * (1 + lv(s, 'isitma') * 0.08);
    default: return 1;
  }
}
export const kantinMul = (s: GameState) => ({ ilkbahar: 1, yaz: 1.1, sonbahar: 1.05, kis: 1.05 })[mevsimOf(s)];
export const wearMul = (s: GameState) => ({ ilkbahar: 1, yaz: 1.15, sonbahar: 1.05, kis: 1.1 })[mevsimOf(s)];
