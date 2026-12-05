import { BAL } from '../constants';
import { money, round } from '../format';
import { addCash, adjTrust, log, queueEvent } from '../helpers';
import { chance, pick, randRange } from '../rng';
import type { GameState, Vehicle } from '../types';

const BUYERS = ['Kadir Bey', 'Recep Usta', 'Nurcan Hanım', 'Tarık', 'Hilmi Amca', 'Seda Hanım', 'Ercan', 'Yusuf Hoca', 'Melih', 'İsmail Abi'];
export const ARCHETYPES = {
  pazarlikci: { label: 'Pazarlıkçı', offer: [0.84, 0.9], max: [0.93, 0.97] },
  aceleci: { label: 'Aceleci', offer: [0.9, 0.95], max: [0.96, 1.0] },
  supheci: { label: 'Şüpheci', offer: [0.86, 0.92], max: [0.94, 0.98] },
} as const;
export type Archetype = keyof typeof ARCHETYPES;

export const carById = (s: GameState, id: string) => s.gallery.vehicles.find((v) => v.id === id);

/** Oyuncunun bildiği değer: kusursuz değer − bilinen kusurlar */
export const carVisibleValue = (v: Vehicle) => v.marketValue - v.revealed.reduce((a, d) => a + d.valueHit, 0);
/** Gerçek değer: tüm kusurlar düşülmüş (toptancı bunu bilir) */
export const carTrueValue = (v: Vehicle) => carVisibleValue(v) - v.hidden.reduce((a, d) => a + d.valueHit, 0);

export function revealAll(s: GameState, v: Vehicle) {
  if (v.hidden.length) {
    v.revealed.push(...v.hidden);
    log(s, `${v.title}: ${v.hidden.map((d) => d.label).join(', ')} çıktı!`, 'bad');
    v.hidden = [];
  }
}

export function sellCar(s: GameState, v: Vehicle, price: number, buyer: string) {
  addCash(s, price, 'arac', `${v.title} satışı (${buyer})`);
  v.status = 'satildi';
  v.soldFor = price;
  v.listPrice = null;
  v.deposit = null;
  adjTrust(s, 2);
  log(s, `${v.title} ${buyer}'e ${money(price)}'ye satıldı. Hayırlı olsun!`, 'good');
}

// ---- aksiyonlar ----
export function canExpertise(s: GameState, v: Vehicle): string | null {
  if (v.status !== 'stokta') return 'Araç müsait değil';
  if (v.expertiseDone) return 'Ekspertiz yapıldı';
  if (s.cash < BAL.expertiseCost) return 'Kasada yeterli para yok';
  if (s.minute + BAL.expertiseMinutes > 19 * 60) return 'Ekspertizler 19:00\'da kapanır';
  return null;
}
export function doExpertise(s: GameState, v: Vehicle): number {
  addCash(s, -BAL.expertiseCost, 'arac', `${v.title} ekspertiz`);
  v.expertiseDone = true;
  if (v.hidden.length) revealAll(s, v);
  else log(s, `${v.title} ekspertizden temiz çıktı.`, 'good');
  return BAL.expertiseMinutes;
}

export function canRepair(s: GameState, v: Vehicle, defectId: string): string | null {
  const d = v.revealed.find((x) => x.id === defectId);
  if (!d) return 'Kusur yok';
  if (v.status !== 'stokta') return 'Araç müsait değil';
  if (s.cash < d.repairCost) return 'Kasada yeterli para yok';
  return null;
}
export function doRepair(s: GameState, v: Vehicle, defectId: string) {
  const d = v.revealed.find((x) => x.id === defectId)!;
  addCash(s, -d.repairCost, 'tamir', `${v.title}: ${d.label}`);
  v.revealed = v.revealed.filter((x) => x.id !== defectId);
  v.status = 'tamirde';
  v.repairReadyDay = s.day + 1;
  log(s, `${v.title} sanayiye gitti (${d.label}). Yarın öğlen hazır.`, 'info');
}

export function canList(s: GameState, v: Vehicle, price: number): string | null {
  if (v.status === 'satildi' || v.status === 'kaporali') return 'Araç müsait değil';
  if (price < carVisibleValue(v) * 0.6) return 'Bu fiyat çok düşük';
  return null;
}
export function doList(s: GameState, v: Vehicle, price: number) {
  v.listPrice = round(price, 1000);
  log(s, `${v.title} ilana ${money(v.listPrice)}'den kondu.`, 'info');
}

export const quickSellPrice = (v: Vehicle) => round(carTrueValue(v) * BAL.quickSellRatio, 1000);
export function canQuickSell(s: GameState, v: Vehicle): string | null {
  if (v.status !== 'stokta') return 'Araç müsait değil';
  return null;
}
export function doQuickSell(s: GameState, v: Vehicle) {
  const hadHidden = v.hidden.length > 0;
  const price = quickSellPrice(v);
  if (hadHidden) revealAll(s, v);
  sellCar(s, v, price, 'Toptancı Cevdet');
  if (hadHidden) log(s, 'Toptancı aracı görür görmez kusuru fark etti, fiyatı ona göre verdi.', 'warn');
}

// ---- zamanla olanlar ----
export function galleryHourly(s: GameState, H: number) {
  for (const v of s.gallery.vehicles) {
    if (v.status === 'tamirde' && H === 12 && v.repairReadyDay !== null && v.repairReadyDay <= s.day) {
      v.status = 'stokta';
      v.repairReadyDay = null;
      log(s, `${v.title} sanayiden geldi, pırıl pırıl.`, 'good');
    }
    if (v.status === 'kaporali' && H === 13 && v.deposit && v.deposit.dueDay <= s.day) {
      queueEvent(s, 'kapora_gunu', { carId: v.id });
    }
    if (v.status === 'stokta' && v.listPrice && (H === 11 || H === 14 || H === 17)) {
      const ratio = v.listPrice / carVisibleValue(v);
      const p = 0.3 * Math.max(0.05, Math.min(1.4, (1.12 - ratio) * 5));
      if (chance(s, p)) {
        const arch = pick(s, Object.keys(ARCHETYPES) as Archetype[]);
        const a = ARCHETYPES[arch];
        queueEvent(s, 'arac_alicisi', {
          carId: v.id,
          buyer: pick(s, BUYERS),
          arch,
          offer: round(v.listPrice * randRange(s, a.offer[0], a.offer[1]), 1000),
          max: round(v.listPrice * randRange(s, a.max[0], a.max[1]), 1000),
          round: 1,
        });
      }
    }
  }
}

export function galleryDailyClose(s: GameState) {
  for (const v of s.gallery.vehicles) {
    if (v.status === 'satildi') continue;
    v.daysInStock++;
    addCash(s, -BAL.carHoldingCost, 'arac', `${v.title} otopark/ilan`);
  }
}
