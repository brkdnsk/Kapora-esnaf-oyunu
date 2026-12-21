/**
 * Pert araç ihalesi: arada bir sigorta şirketi ağır hasarlı araç ihalesi açar.
 * Ucuza alınır, sanayide ya da ustada toparlanır, pert kaydıyla ama kârla satılır.
 * Risk: toparlarken sökülen yerden gizli hasar çıkabilir (mevcut gizli kusur sistemi).
 * Ana RNG'ye dokunmaz: ihale günü, araç ve rakip teklif yerel hash ile belirlenir.
 */
import { round, money } from '../format';
import { addCash, log, queueEvent } from '../helpers';
import type { Defect, GameState, Vehicle } from '../types';
import { CAR_TEMPLATES, carValue } from '../content/cars';
import { MARKET_DAY, marketOpen, stockCount } from './gallery';

export const CARD = 'pert_ihalesi';
/** İhaleler arası en az gün */
export const GAP = 6;
/** Uygun günde ihale gelme ihtimali */
export const DAY_CHANCE = 0.16;
/** Teklif seviyeleri: muhammen bedelin (araç değerinin) oranı */
export const BIDS = [0.5, 0.55, 0.6] as const;
/** Rakip galericilerin en yüksek teklifi bu aralıkta (değere oran) */
const RIVAL = [0.47, 0.59] as const;

function hash(a: number, b: number) {
  let h = (a ^ 0x1b873593) + b * 0xcc9e2d51;
  h = Math.imul(h ^ (h >>> 16), 0x7feb352d);
  h = Math.imul(h ^ (h >>> 15), 0x846ca68b);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

const DAMAGE = [
  { label: 'Önden ağır çarpma', part: 'kaporta', hidden: 'motor', hiddenLabel: 'Motor bloğu çatlak çıktı' },
  { label: 'Yandan ağır çarpma', part: 'kaporta', hidden: 'suspansiyon', hiddenLabel: 'Şasi eğik çıktı, ön takım baştan' },
  { label: 'Sel hasarı', part: 'elektrik', hidden: 'elektrik', hiddenLabel: 'Beyin ve kablo tesisatı su almış' },
  { label: 'Arkadan ağır çarpma', part: 'kaporta', hidden: 'sanziman', hiddenLabel: 'Şanzıman yuvası zarar görmüş' },
] as const;

export interface PertCtx { vehicle: Vehicle; value: number; rival: number; damage: string; company: string }

const COMPANIES = ['Anadolu Kasko', 'Güven Sigorta', 'Marmara Sigorta', 'Ege Kasko'];

/** Bugün için ihale aracı (deterministik) */
export function makePert(s: GameState): PertCtx {
  const r = (k: number) => hash(s.seed + k * 977, s.day);
  const tpl = CAR_TEMPLATES[Math.floor(r(1) * CAR_TEMPLATES.length)];
  const year = tpl.years[0] + Math.floor(r(2) * (tpl.years[1] - tpl.years[0] + 1));
  const km = round((2026 - year) * (9000 + r(3) * 9000), 1000);
  const value = carValue(tpl.base, year, km, s.gallery.index);
  const dmg = DAMAGE[Math.floor(r(4) * DAMAGE.length)];
  const id = `p${s.seed % 1000}_${s.day}`;
  const heavy: Defect = { id: `${id}h`, part: dmg.part, label: `Ağır hasar: ${dmg.label.toLowerCase()}`, repairCost: round(value * (0.15 + r(5) * 0.06), 1000), valueHit: round(value * 0.3, 1000) };
  const record: Defect = { id: `${id}k`, part: 'tramer', label: 'Pert kaydı (ağır hasar)', repairCost: 0, valueHit: round(value * 0.17, 1000) };
  const hidden: Defect[] = r(6) < 0.4 ? [{ id: `${id}g`, part: dmg.hidden, label: dmg.hiddenLabel, repairCost: round(value * (0.06 + r(7) * 0.06), 1000), valueHit: round(value * 0.1, 1000) }] : [];
  const vehicle: Vehicle = {
    id, title: `${year} ${tpl.title}`, segment: tpl.segment, year, km, fuel: tpl.fuels[Math.floor(r(8) * tpl.fuels.length)], color: ['Beyaz', 'Siyah', 'Gümüş gri', 'Kırmızı'][Math.floor(r(9) * 4)],
    marketValue: value, boughtFor: 0, hidden, revealed: [heavy, record], expertiseDone: false, listPrice: null, daysInStock: 0, status: 'stokta',
    repairReadyDay: null, deposit: null, soldFor: null, pert: true,
    story: dmg.label === 'Sel hasarı' ? 'Bodrum otoparkında sel bastı, motor çalıştırılmadan çekildi.' : 'Kaza sonrası çekiciyle yediemine çekildi, ihaleye çıktı.',
  };
  return { vehicle, value, rival: round(value * (RIVAL[0] + r(10) * (RIVAL[1] - RIVAL[0])), 1000), damage: dmg.label, company: COMPANIES[Math.floor(r(11) * COMPANIES.length)] };
}

export const bidAmount = (c: PertCtx, k: number) => round(c.value * k, 1000);
/** Kazanma ihtimali: rakip teklif aralığına göre dürüst etiket */
export function winChance(k: number) {
  return Math.max(0, Math.min(1, (k - RIVAL[0]) / (RIVAL[1] - RIVAL[0])));
}

/** Toparlanırsa beklenen satış değeri (gizli hasar hariç): kusursuz değer − pert kaydı */
export const fixedValue = (c: PertCtx) => c.value - c.vehicle.revealed.filter((d) => d.repairCost === 0).reduce((a, d) => a + d.valueHit, 0);
export const heavyCost = (c: PertCtx) => c.vehicle.revealed.filter((d) => d.repairCost > 0).reduce((a, d) => a + d.repairCost, 0);

/** Sabah: arada bir ihale duyurusu */
export function pertMorning(s: GameState) {
  if (!marketOpen(s) || s.day < MARKET_DAY + 2) return;
  if ((s.cooldowns.pert_ihale ?? 0) > s.day) return;
  if (hash(s.seed + 4242, s.day) >= DAY_CHANCE) return;
  s.cooldowns.pert_ihale = s.day + GAP;
  queueEvent(s, CARD, makePert(s) as unknown as Record<string, unknown>);
}

export function canBid(s: GameState, c: PertCtx, k: number): string | null {
  if (stockCount(s) >= s.gallery.capacity) return `Galeri dolu (${s.gallery.capacity} araç)`;
  if (s.cash < bidAmount(c, k)) return 'Kasada yeterli para yok';
  return null;
}

/** Kapalı zarf: teklif rakibin üstündeyse araç senin. Döndürür: kazandı mı */
export function bid(s: GameState, c: PertCtx, k: number) {
  const amt = bidAmount(c, k);
  if (amt <= c.rival) {
    log(s, `Pert ihalesini ${money(c.rival)} veren başka bir galerici aldı. Senin teklifin ${money(amt)} kaldı.`, 'warn');
    return false;
  }
  const v: Vehicle = structuredClone(c.vehicle);
  v.boughtFor = amt;
  v.daysInStock = 0;
  addCash(s, -amt, 'arac', `${v.title} pert ihalesi`);
  s.gallery.vehicles.push(v);
  log(s, `Pert ihalesi senin: ${v.title} ${money(amt)}. Ağır hasarı tamir ettir, pert kaydıyla sat.`, 'good');
  return true;
}
