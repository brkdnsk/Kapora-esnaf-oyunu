import { kahveMacMul } from './ajanda';
import { WEEKDAY_DEMAND } from '../constants';
import { money, round } from '../format';
import { addCash, adjTrust, clamp, log, weekday } from '../helpers';
import { chance, randRange } from '../rng';
import type { BizId, BizState, GameState } from '../types';
import { addNote } from './finance';
import { ek } from '../tr';

/**
 * Çarşı dükkânları. Her biri gün içinde saat saat müşteri alır, büyütülebilir ve
 * galeri/sahaya bir katkı verir. Yıpranmayı çırak her gece kendisi onarır.
 */
export interface BizDef {
  id: BizId;
  icon: string;
  name: string;
  pitch: string; // kısa tanıtım
  synergy: string; // diğer işlere katkısı
  cost: number; // kuruluş
  upgradeCost: number; // seviye 2 ve 3 için
  unlock: { day: number; trust: number };
  hours: [number, number]; // açık saatler [başlangıç, bitiş)
  /** saat başına ortalama müşteri (seviye 1, normal gün, tam bakım) */
  rate: (H: number) => number;
  ticket: number; // müşteri başına ortalama ciro
  dailyCost: number; // malzeme + çırak yevmiyesi
  wearPerCustomer: number;
  maintCost: number;
}

export const BIZ: Record<BizId, BizDef> = {
  kahvehane: {
    id: 'kahvehane', icon: '🫖', name: 'Kahvehane',
    pitch: 'Sahanın yanında çay, okey, maç yayını. Az kazandırır ama hep açık.',
    synergy: 'Kantin cirosu %20 artar, esnaf güveni her gün biraz yükselir.',
    cost: 55000, upgradeCost: 40000, unlock: { day: 5, trust: 0 },
    hours: [9, 24], rate: (H) => (H >= 19 ? 4.2 : H >= 12 ? 2.6 : 1.6), ticket: 75, dailyCost: 1300, wearPerCustomer: 0.12, maintCost: 3500,
  },
  yikama: {
    id: 'yikama', icon: '🧽', name: 'Oto yıkama',
    pitch: 'Galerinin arkasına köpüklü yıkama. Hafta sonu kuyruk olur.',
    synergy: 'Galeriye gelen alıcı %20 artar (araçlar pırıl pırıl).',
    cost: 100000, upgradeCost: 70000, unlock: { day: 10, trust: 40 },
    hours: [9, 20], rate: (H) => (H >= 11 && H < 17 ? 2.8 : 1.6), ticket: 230, dailyCost: 2200, wearPerCustomer: 0.35, maintCost: 6000,
  },
  lastikci: {
    id: 'lastikci', icon: '🛞', name: 'Lastikçi & servis',
    pitch: 'Lastik, balans, yağ değişimi. Usta müşterisi düzenli, cirosu yüksek.',
    synergy: 'Sanayi tamirleri %25 ucuzlar, ekspertiz yarı fiyat.',
    cost: 160000, upgradeCost: 110000, unlock: { day: 14, trust: 45 },
    hours: [9, 19], rate: (H) => (H < 12 ? 1.4 : 1.0), ticket: 700, dailyCost: 3500, wearPerCustomer: 0.6, maintCost: 9000,
  },
};
export const BIZ_IDS = Object.keys(BIZ) as BizId[];
export const MAX_BIZ_LEVEL = 3;
/** Senetle kurulumda peşinat oranı ve vade */
export const BIZ_SENET_DOWN = 0.4;
export const BIZ_SENET_DAYS = 10;
export const BIZ_SENET_MARKUP = 1.1;

export const bizOf = (s: GameState, id: BizId): BizState | undefined => s.biz?.[id];
export const owns = (s: GameState, id: BizId) => !!bizOf(s, id);

export function lockedReason(s: GameState, id: BizId): string | null {
  const d = BIZ[id];
  if (owns(s, id)) return 'Zaten senin';
  if (s.day < d.unlock.day) return `${d.unlock.day}. günde açılır`;
  if (s.trust < d.unlock.trust) return `Esnaf güveni ${d.unlock.trust} olmalı`;
  return null;
}

export function canOpen(s: GameState, id: BizId, senet: boolean): string | null {
  const l = lockedReason(s, id);
  if (l) return l;
  const need = senet ? BIZ[id].cost * BIZ_SENET_DOWN : BIZ[id].cost;
  if (s.cash < need) return senet ? 'Peşinata kasa yetmiyor' : 'Kasada yeterli para yok';
  if (senet && s.trust < 30) return 'Güven düşük, senet almazlar';
  return null;
}

export function openBiz(s: GameState, id: BizId, senet: boolean) {
  const d = BIZ[id];
  s.biz ??= {};
  if (senet) {
    const down = round(d.cost * BIZ_SENET_DOWN, 1000);
    addCash(s, -down, 'isletme', `${d.name} kuruluş peşinatı`);
    addNote(s, { direction: 'borc', amount: (d.cost - down) * BIZ_SENET_MARKUP, dueDay: s.day + BIZ_SENET_DAYS, counterparty: `${d.name} müteahhidi`, reason: 'Kuruluş senedi' });
  } else addCash(s, -d.cost, 'isletme', `${d.name} kuruluşu`);
  s.biz[id] = { level: 1, condition: 100, openedDay: s.day, todayCustomers: 0, todayIncome: 0, lastDayIncome: 0, boostDays: 0 };
  adjTrust(s, 2);
  log(s, `${d.name} açıldı! Hayırlı olsun.`, 'good');
}

export function canUpgradeBiz(s: GameState, id: BizId): string | null {
  const b = bizOf(s, id);
  if (!b) return 'Önce aç';
  if (b.level >= MAX_BIZ_LEVEL) return 'En üst seviye';
  if (s.cash < BIZ[id].upgradeCost * b.level) return 'Kasada yeterli para yok';
  return null;
}
export function upgradeBiz(s: GameState, id: BizId) {
  const b = bizOf(s, id)!;
  const c = BIZ[id].upgradeCost * b.level;
  addCash(s, -c, 'isletme', `${BIZ[id].name} büyütme`);
  b.level++;
  b.condition = 100;
  log(s, `${BIZ[id].name} ${b.level}. seviyeye büyüdü.`, 'good');
}

export function canMaintainBiz(s: GameState, id: BizId): string | null {
  const b = bizOf(s, id);
  if (!b) return 'Önce aç';
  if (b.condition >= 95) return 'Zaten iyi durumda';
  if (s.cash < BIZ[id].maintCost) return 'Kasada yeterli para yok';
  return null;
}
export function maintainBiz(s: GameState, id: BizId) {
  const b = bizOf(s, id)!;
  addCash(s, -BIZ[id].maintCost, 'bakim', `${BIZ[id].name} bakımı`);
  b.condition = clamp(b.condition + 45, 0, 100);
  log(s, `${BIZ[id].name} bakımı yapıldı.`, 'info');
  return 45;
}

/** Gece bakımı: çırak işçiliği elle bakımın 3 katı; dükkân her sabah tam bakımlı açılır */
export const NIGHT_FIX_MUL = 3;
export const nightFix = (id: BizId, cond: number) => Math.round((BIZ[id].maintCost * NIGHT_FIX_MUL * (100 - cond)) / 45 / 50) * 50;

const levelMul = (lv: number) => [0, 1, 1.6, 2.1][lv] ?? 1;

// ───────── işe özgü mekanikler ve eklentiler ─────────
export interface AddonDef { id: string; name: string; cost: number; effect: string }
export const ADDONS: Record<BizId, AddonDef[]> = {
  kahvehane: [
    { id: 'ekran', name: 'Dev ekran', cost: 25000, effect: 'Maç yayını gecesi %40 daha kalabalık.' },
    { id: 'bahce', name: 'Bahçe', cost: 35000, effect: 'Her saat %25 daha çok müşteri.' },
    { id: 'tost', name: 'Tost-çorba tezgâhı', cost: 20000, effect: 'Müşteri başı ciro %35 artar.' },
  ],
  yikama: [
    { id: 'kopuk', name: 'Köpük makinesi', cost: 18000, effect: 'Yıpranma %40 azalır, %15 daha çok müşteri.' },
    { id: 'kapali', name: 'Kapalı yıkama alanı', cost: 40000, effect: 'Hafta içi %20 daha çok müşteri.' },
    { id: 'abonelik', name: 'Abonelik kartı', cost: 15000, effect: 'Aylık abonelerden her gün sabit gelir.' },
  ],
  lastikci: [
    { id: 'balans', name: 'Balans makinesi', cost: 22000, effect: 'Müşteri başı ciro %20 artar.' },
    { id: 'lift', name: 'Lift', cost: 45000, effect: '%30 daha çok müşteri.' },
    { id: 'yag', name: 'Yağ değişim ünitesi', cost: 30000, effect: '%20 daha çok müşteri; galeri tamirleri %10 daha ucuz.' },
  ],
};
export const MODES: Record<BizId, { id: string; name: string; hint: string }[]> = {
  kahvehane: [
    { id: 'cay', name: 'Çay-okey', hint: 'Sakin, her gün aynı.' },
    { id: 'mac', name: 'Maç yayını', hint: 'Akşam kalabalık; yayın aboneliği günde 600 ₺.' },
    { id: 'turnuva', name: 'Okey turnuvası', hint: 'Hafta sonu dolar, esnaf güveni artar.' },
  ],
  yikama: [
    { id: 'hizli', name: 'Hızlı yıkama', hint: 'Ucuz, çok araba.' },
    { id: 'standart', name: 'İç-dış', hint: 'Dengeli.' },
    { id: 'detay', name: 'Detaylı temizlik', hint: 'Pahalı, az ama kârlı.' },
  ],
  lastikci: [],
};
export const hasAddon = (s: GameState, id: BizId, a: string) => !!bizOf(s, id)?.addons?.includes(a);
export function canBuyAddon(s: GameState, id: BizId, a: string): string | null {
  const b = bizOf(s, id);
  const d = ADDONS[id].find((x) => x.id === a);
  if (!b || !d) return 'Önce aç';
  if (b.addons?.includes(a)) return 'Var';
  if (s.cash < d.cost) return 'Kasada yeterli para yok';
  return null;
}
export function buyAddon(s: GameState, id: BizId, a: string) {
  const b = bizOf(s, id)!;
  const d = ADDONS[id].find((x) => x.id === a)!;
  addCash(s, -d.cost, 'isletme', `${BIZ[id].name}: ${d.name}`);
  b.addons = [...(b.addons ?? []), a];
  log(s, `${ek(BIZ[id].name, 'e')} ${d.name.toLowerCase()} geldi.`, 'good');
}
export function setMode(s: GameState, id: BizId, mode: string) {
  const b = bizOf(s, id);
  if (b && MODES[id].some((m) => m.id === mode)) b.mode = mode;
}
export const DEFAULT_MODE: Record<BizId, string> = { kahvehane: 'cay', yikama: 'standart', lastikci: '' };
export const modeOf = (s: GameState, id: BizId) => bizOf(s, id)?.mode ?? DEFAULT_MODE[id];

/** Lastik deposu: fiyat gün gün oynar, mevsim geçişinde talep patlar */
export const TIRE_SELL = 2600;
/** Satış fiyatı mevsime göre: geçişte 2.900, normalde 2.300. Toptan pahalıyken alan zarar eder. */
export const tireSell = (s: GameState) => (tireSeason(s) ? 2900 : 2300);
export const tirePrice = (s: GameState) => Math.round(1600 + 600 * Math.sin(s.day * 0.9) + 250 * Math.cos(s.day * 2.3));
export const tireSeason = (s: GameState) => { const d = ((s.day - 1) % 30) + 1; return (d >= 10 && d <= 14) || (d >= 25 && d <= 29); };
export function canBuyTires(s: GameState, n: number): string | null {
  const b = bizOf(s, 'lastikci');
  if (!b) return 'Önce aç';
  if ((b.stock ?? 0) + n > 40) return 'Depo dolu (40 takım)';
  if (s.cash < tirePrice(s) * n) return 'Kasada yeterli para yok';
  return null;
}
export function buyTires(s: GameState, n: number) {
  const b = bizOf(s, 'lastikci')!;
  addCash(s, -tirePrice(s) * n, 'isletme', `Toptan lastik (${n} takım)`);
  b.stock = (b.stock ?? 0) + n;
  log(s, `Depoya ${n} takım lastik girdi (takımı ${money(tirePrice(s))}).`, 'info');
}

/** Galerideki araçları yıka: birkaç gün vitrinde %2,5 daha değerli görünür */
export const WASH_COST = 350;
export const washable = (s: GameState) => s.gallery.vehicles.filter((v) => v.status === 'stokta' && !v.washedDay);
export function canWashGallery(s: GameState): string | null {
  if (!owns(s, 'yikama')) return 'Önce oto yıkama aç';
  const n = washable(s).length;
  if (!n) return 'Yıkanacak araç yok';
  if (s.cash < n * WASH_COST) return 'Kasada yeterli para yok';
  return null;
}
export function washGallery(s: GameState) {
  const list = washable(s);
  addCash(s, -list.length * WASH_COST, 'isletme', `Galeri araçları yıkandı (${list.length})`);
  for (const v of list) v.washedDay = s.day;
  log(s, `${list.length} araç pırıl pırıl: vitrinde daha değerli görünüyorlar.`, 'good');
  return 30;
}

function bizMul(s: GameState, id: BizId, H: number) {
  const wd = weekday(s.day);
  const mode = modeOf(s, id);
  let n = 1, t = 1;
  if (id === 'kahvehane') {
    if (mode === 'mac' && H >= 19) n *= 1.6 * (hasAddon(s, id, 'ekran') ? 1.4 : 1) * kahveMacMul(s, H);
    if (mode === 'turnuva' && wd >= 5 && H >= 13) { n *= 1.5; t *= 1.3; }
    if (hasAddon(s, id, 'bahce')) n *= 1.25;
    if (hasAddon(s, id, 'tost')) t *= 1.35;
  } else if (id === 'yikama') {
    if (mode === 'hizli') { n *= 1.3; t *= 0.7; }
    if (mode === 'detay') { n *= 0.55; t *= 2.2; }
    if (hasAddon(s, id, 'kopuk')) n *= 1.15;
    if (hasAddon(s, id, 'kapali') && wd <= 4) n *= 1.2;
  } else {
    if (tireSeason(s)) n *= 1.8;
    if (hasAddon(s, id, 'lift')) n *= 1.3;
    if (hasAddon(s, id, 'yag')) n *= 1.2;
    if (hasAddon(s, id, 'balans')) t *= 1.2;
  }
  return { n, t };
}
const condMul = (c: number) => 0.45 + 0.55 * (c / 100);

/** Bir saatte beklenen müşteri (UI'da da gösterilir) */
export function expectedPerHour(s: GameState, id: BizId, H: number) {
  const b = bizOf(s, id);
  const d = BIZ[id];
  if (!b || H < d.hours[0] || H >= d.hours[1]) return 0;
  const sat = id === 'kahvehane' ? 0.7 + s.satisfaction / 170 : 1;
  return d.rate(H) * WEEKDAY_DEMAND[weekday(s.day)] * levelMul(b.level) * condMul(b.condition) * sat * (b.boostDays > 0 ? 1.4 : 1) * bizMul(s, id, H).n;
}

/** Her tam saatte: bir önceki saatin müşterileri */
export function bizHourly(s: GameState, H: number) {
  if (!s.biz) return;
  for (const id of BIZ_IDS) {
    const b = s.biz[id];
    if (!b) continue;
    const lam = expectedPerHour(s, id, H - 1);
    if (lam <= 0) continue;
    const n = Math.ceil(lam * 2) + 1;
    let k = 0;
    for (let i = 0; i < n; i++) if (chance(s, lam / n)) k++;
    if (!k) continue;
    let gross = Math.round(k * BIZ[id].ticket * bizMul(s, id, H - 1).t * randRange(s, 0.85, 1.15));
    if (id === 'lastikci' && (b.stock ?? 0) > 0) {
      // müşterilerin bir kısmı lastik de alır: depodan satılır
      const sold = Math.min(b.stock!, Math.round(k * (tireSeason(s) ? 0.7 : 0.35)));
      b.stock! -= sold;
      gross += sold * tireSell(s);
    }
    addCash(s, gross, 'isletme', `${BIZ[id].name} · ${k} müşteri`);
    b.todayCustomers += k;
    b.todayIncome += gross;
    b.condition = clamp(b.condition - BIZ[id].wearPerCustomer * k * (id === 'yikama' && hasAddon(s, id, 'kopuk') ? 0.6 : 1), 0, 100);
  }
}

export function bizDailyClose(s: GameState) {
  if (!s.biz) return;
  for (const id of BIZ_IDS) {
    const b = s.biz[id];
    if (!b) continue;
    const cost = BIZ[id].dailyCost * (1 + 0.35 * (b.level - 1)) + (id === 'kahvehane' && modeOf(s, id) === 'mac' ? 600 : 0);
    addCash(s, -cost, 'isletme', `${BIZ[id].name} malzeme + çırak`);
    if (id === 'yikama' && hasAddon(s, id, 'abonelik')) {
      const subs = 20 + b.level * 10;
      addCash(s, subs * 45, 'isletme', `Yıkama abonelikleri (${subs} kart)`);
      b.todayIncome += subs * 45;
    }
    if (id === 'kahvehane' && modeOf(s, id) === 'turnuva' && weekday(s.day) >= 5) adjTrust(s, 0.4);
    b.lastDayIncome = b.todayIncome - cost;
    b.todayIncome = 0;
    b.todayCustomers = 0;
    if (b.boostDays > 0) b.boostDays--;
    // bakım artık elle yapılmaz: çırak her gece yıpranan kadarını onarır (panel kararı S3)
    if (b.condition < 99) {
      const fix = nightFix(id, b.condition);
      addCash(s, -fix, 'bakim', `${BIZ[id].name} gece bakımı`);
      b.lastDayIncome -= fix;
      b.condition = 100;
    }
  }
  if (owns(s, 'kahvehane')) adjTrust(s, 0.3);
  for (const v of s.gallery.vehicles) if (v.washedDay && s.day - v.washedDay >= 4) v.washedDay = undefined;
}

/** İşletme değeri (net durum için): kuruluş + büyütmelerin %50'si, bakıma göre */
export function bizValue(s: GameState) {
  if (!s.biz) return 0;
  let v = 0;
  for (const id of BIZ_IDS) {
    const b = s.biz[id];
    if (!b) continue;
    let spent = BIZ[id].cost;
    for (let l = 1; l < b.level; l++) spent += BIZ[id].upgradeCost * l;
    v += spent * 0.5 * (0.7 + 0.3 * (b.condition / 100));
  }
  return v;
}

// ── katkılar (diğer sistemler okur) ──
export const buyerBoost = (s: GameState) => (owns(s, 'yikama') ? 1.2 : 1);
export const kantinBoost = (s: GameState) => (owns(s, 'kahvehane') ? 1.2 : 1);
export const repairDiscount = (s: GameState) => (owns(s, 'lastikci') ? (hasAddon(s, 'lastikci', 'yag') ? 0.65 : 0.75) : 1);
export const expertiseDiscount = (s: GameState) => (owns(s, 'lastikci') ? 0.5 : 1);

export const bizSummary = (s: GameState) =>
  BIZ_IDS.filter((id) => owns(s, id)).map((id) => `${BIZ[id].name} ${money(s.biz![id]!.lastDayIncome)}`).join(', ');
