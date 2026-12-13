/**
 * Kantin menüsü: çay-kolanın yanında tost, gözleme, kumpir. Malzeme peşin alınır (stok),
 * fiyatı sen koyarsın; pahalıysa az satar. Gece stokun bir kısmı bozulur.
 */
import { money } from '../format';
import { addCash, log } from '../helpers';
import { randRange } from '../rng';
import type { GameState, MenuKey } from '../types';

export interface MenuDef { key: MenuKey; name: string; level: number; cost: number; base: number; batch: number }
export const MENU: Record<MenuKey, MenuDef> = {
  tost: { key: 'tost', name: 'Kaşarlı tost', level: 1, cost: 45, base: 120, batch: 20 },
  gozleme: { key: 'gozleme', name: 'Gözleme', level: 2, cost: 60, base: 170, batch: 20 },
  kumpir: { key: 'kumpir', name: 'Kumpir', level: 3, cost: 95, base: 250, batch: 15 },
};
export const MENU_KEYS = Object.keys(MENU) as MenuKey[];
export const SPOIL = 0.25;

export const itemOf = (s: GameState, k: MenuKey) => s.pitch.menu?.[k];
export const menuLocked = (s: GameState, k: MenuKey) =>
  s.pitch.facilities.kantin.level < MENU[k].level ? `Kantin Sv.${MENU[k].level} gerekir` : null;

export function canStock(s: GameState, k: MenuKey): string | null {
  const l = menuLocked(s, k);
  if (l) return l;
  if (s.cash < MENU[k].cost * MENU[k].batch) return 'Kasada yeterli para yok';
  return null;
}
export function stock(s: GameState, k: MenuKey) {
  const d = MENU[k];
  s.pitch.menu ??= {};
  const it = (s.pitch.menu[k] ??= { price: d.base, stock: 0 });
  addCash(s, -d.cost * d.batch, 'kantin', `${d.name} malzemesi (${d.batch} porsiyon)`);
  it.stock += d.batch;
  log(s, `${d.batch} porsiyon ${d.name.toLowerCase()} malzemesi alındı.`, 'info');
}
export function setPrice(s: GameState, k: MenuKey, price: number) {
  s.pitch.menu ??= {};
  const it = (s.pitch.menu[k] ??= { price: MENU[k].base, stock: 0 });
  it.price = Math.max(MENU[k].cost, Math.min(MENU[k].base * 2, Math.round(price / 10) * 10));
}
/** Fiyat çarpanı: taban fiyatta 1, iki katında ~0.3 */
export const priceMul = (k: MenuKey, price: number) => Math.pow(MENU[k].base / Math.max(1, price), 1.8);
/** Maç başı beklenen satış (arayüz için) */
export const expectedSale = (s: GameState, k: MenuKey) => {
  const it = itemOf(s, k);
  if (!it) return 0;
  return Math.min(it.stock, 3 * priceMul(k, it.price) * (0.6 + s.satisfaction / 125));
};

/** Maç sonu: menüden satış */
export function menuMatchSales(s: GameState) {
  if (!s.pitch.menu) return;
  let total = 0;
  const parts: string[] = [];
  for (const k of MENU_KEYS) {
    const it = s.pitch.menu[k];
    if (!it || it.stock <= 0 || menuLocked(s, k)) continue;
    const n = Math.min(it.stock, Math.round(randRange(s, 1.5, 4.5) * priceMul(k, it.price) * (0.6 + s.satisfaction / 125)));
    if (n <= 0) continue;
    it.stock -= n;
    total += n * it.price;
    parts.push(`${n} ${MENU[k].name.toLowerCase()}`);
  }
  if (total > 0) addCash(s, total, 'kantin', `Kantin menüsü: ${parts.join(', ')}`);
}

/** Gece: taze ürünün bir kısmı bozulur */
export function menuDailyClose(s: GameState) {
  if (!s.pitch.menu) return;
  let lost = 0;
  for (const k of MENU_KEYS) {
    const it = s.pitch.menu[k];
    if (!it || it.stock <= 0) continue;
    const spoil = Math.ceil(it.stock * SPOIL);
    it.stock -= spoil;
    lost += spoil * MENU[k].cost;
  }
  if (lost > 0) log(s, `Kantinde ${money(lost)} değerinde malzeme bozuldu. Az ve sık al.`, 'info');
}
