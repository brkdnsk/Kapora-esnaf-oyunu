/**
 * Malzeme dolabı: krampon ve kaleci eldiveni kiralama.
 * Stok alırsın; her maçta birkaç oyuncu kiralar, para gelir. Her kiralama malzemeyi yıpratır:
 * yıpranma dolunca bir parça kullanılmaz olur. Ara sıra biri geri getirmez (bekçi/kamera varsa olmaz).
 * Kaç kişinin kiralayacağı hash ile belirlenir: RNG akışı değişmez.
 */
import { money } from '../format';
import { addCash, log } from '../helpers';
import type { GameState } from '../types';
import { onDuty } from './staff';

export type GearId = 'krampon' | 'eldiven';
export interface GearDef { id: GearId; label: string; unit: string; pack: number; cost: number; rent: number; wear: number; max: number; perMatch: number }
export interface GearStock { count: number; wear: number; earned: number }

export const GEAR: Record<GearId, GearDef> = {
  krampon: { id: 'krampon', label: 'Krampon', unit: 'çift', pack: 4, cost: 2400, rent: 70, wear: 6, max: 16, perMatch: 2.2 },
  eldiven: { id: 'eldiven', label: 'Kaleci eldiveni', unit: 'çift', pack: 2, cost: 900, rent: 45, wear: 7, max: 8, perMatch: 0.9 },
};
export const GEAR_IDS = Object.keys(GEAR) as GearId[];
export const GEAR_DAY = 3;
/** Geri getirilmeme ihtimali (maç başı, kiralayan başına) */
const LOSS = 0.04;

const hash = (n: number) => {
  let x = n | 0;
  x = Math.imul(x ^ (x >>> 16), 0x45d9f3b);
  x = Math.imul(x ^ (x >>> 16), 0x45d9f3b);
  return ((x ^ (x >>> 16)) >>> 0) / 4294967296;
};

export function stockOf(s: GameState, id: GearId): GearStock {
  s.malzeme ??= {};
  return (s.malzeme[id] ??= { count: 0, wear: 0, earned: 0 });
}
export const countOf = (s: GameState, id: GearId) => s.malzeme?.[id]?.count ?? 0;
export const lowStock = (s: GameState) => GEAR_IDS.some((id) => (s.malzeme?.[id]?.earned ?? 0) > 0 && countOf(s, id) <= 1);

export function canBuy(s: GameState, id: GearId): string | null {
  if (s.day < GEAR_DAY) return `${GEAR_DAY}. günden itibaren`;
  const g = GEAR[id];
  if (countOf(s, id) + g.pack > g.max) return 'Dolap dolu';
  if (s.cash < g.cost) return 'Kasada yeterli para yok';
  return null;
}

export function buy(s: GameState, id: GearId) {
  const g = GEAR[id];
  const st = stockOf(s, id);
  addCash(s, -g.cost, 'yatirim_tesis', `${g.pack} ${g.unit} ${g.label.toLocaleLowerCase('tr-TR')}`);
  st.count += g.pack;
  log(s, `Dolaba ${g.pack} ${g.unit} ${g.label.toLocaleLowerCase('tr-TR')} kondu. Maçta kiralayan olur.`, 'good');
}

/** Maç bitince: kiralayanlar öder, malzeme yıpranır, ara sıra biri kaybolur */
export function gearAfterMatch(s: GameState, hour: number) {
  if (!s.malzeme) return;
  const guarded = !!onDuty(s, 'bekci') || (s.pitch.extras?.kamera?.level ?? 0) >= 1;
  for (const id of GEAR_IDS) {
    const st = s.malzeme[id];
    if (!st || st.count <= 0) continue;
    const g = GEAR[id];
    const r = hash(s.seed * 389 + s.day * 61 + hour * 7 + (id === 'eldiven' ? 3 : 0));
    const renters = Math.min(st.count, Math.floor(g.perMatch + r));
    if (renters <= 0) continue;
    const pay = renters * g.rent;
    addCash(s, pay, 'kantin', `${g.label} kirası (${renters} ${g.unit})`);
    st.earned += pay;
    st.wear += renters * g.wear;
    while (st.wear >= 100 && st.count > 0) {
      st.wear -= 100;
      st.count--;
      log(s, `Bir ${g.unit} ${g.label.toLocaleLowerCase('tr-TR')} yırtıldı, çöpe gitti. Dolapta ${st.count} kaldı.`, 'warn');
    }
    if (!guarded && st.count > 0 && hash(s.seed * 17 + s.day * 13 + hour) < LOSS * renters) {
      st.count--;
      log(s, `Kiralanan ${g.label.toLocaleLowerCase('tr-TR')} geri gelmedi. Dolapta ${st.count} kaldı (bekçi ya da kamera olsa olmazdı).`, 'warn');
    }
    if (st.count === 0) log(s, `${g.label} bitti! Dolaba yenisini koymazsan kiralama durur.`, 'bad');
  }
}

/** Arayüz için: bir paketin kaç maçta kendini çıkaracağı */
export const paybackMatches = (id: GearId) => Math.ceil(GEAR[id].cost / (GEAR[id].rent * GEAR[id].perMatch));
export const describe = (id: GearId) => `${GEAR[id].pack} ${GEAR[id].unit} ${money(GEAR[id].cost)} · kira ${money(GEAR[id].rent)}`;
