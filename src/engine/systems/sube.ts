/**
 * Halı saha şubeleri: 2. sezondan sonra ya da Esnaf rütbesinde açılır. Her şubeyi bir müdür
 * işletir; gün içinde detaylı oynanmaz, gece ciro ve sorunlar özetlenir.
 */
import { WEEKDAY_DEMAND } from '../constants';
import { money } from '../format';
import { addCash, adjTrust, clamp, log, queueEvent, uid, weekday } from '../helpers';
import { chance, randRange } from '../rng';
import type { Branch, GameState, SemtId } from '../types';
import { rankIndex } from './career';
import { season } from './finance';

export interface SemtDef { id: SemtId; name: string; pitch: string; cost: number; rent: number; demand: number; price: number; weekendMul: number }
export const SEMTLER: Record<SemtId, SemtDef> = {
  sanayi: { id: 'sanayi', name: 'Sanayi şubesi', pitch: 'Ucuz kira, işçi takımları. Talep orta, fiyat düşük.', cost: 150000, rent: 2200, demand: 0.75, price: 2000, weekendMul: 1.1 },
  sahil: { id: 'sahil', name: 'Sahil şubesi', pitch: 'Hafta sonu dolup taşar, hafta içi sakin.', cost: 210000, rent: 3200, demand: 0.85, price: 2600, weekendMul: 1.55 },
  merkez: { id: 'merkez', name: 'Merkez şubesi', pitch: 'Kira pahalı ama her akşam dolu, fiyat yüksek.', cost: 290000, rent: 4800, demand: 1.05, price: 3000, weekendMul: 1.2 },
};
export const SEMT_IDS = Object.keys(SEMTLER) as SemtId[];
export const MANAGER = {
  usta: { label: 'Deneyimli müdür', wage: 1800, eff: 1, setup: 1, desc: 'Maaşı yüksek, işini bilir.' },
  akraba: { label: 'Kuzen Yusuf', wage: 900, eff: 0.85, setup: 0.75, desc: 'Tadilatı kendi eliyle yapar: kuruluş %25 ucuz. Ama kasaya bazen eksik koyar.' },
} as const;
export const BRANCH_MAX_LEVEL = 3;
export const branchUpgradeCost = (b: Branch) => Math.round(SEMTLER[b.semt].cost * 0.45 * b.level);
export const BRANCH_MAINT = 6000;
/** Seviyeye göre akşam maç saati: tek saha 5, iki saha 8, kapalı sahayla 10 */
export const branchSlots = (level: number) => [5, 8, 10][Math.max(0, Math.min(2, level - 1))];

export const branches = (s: GameState) => s.branches ?? [];
export function branchLocked(s: GameState): string | null {
  if (season(s) >= 2 || rankIndex(s) >= 3) return null;
  return '2. sezonda ya da Esnaf rütbesinde açılır';
}
export function canOpenBranch(s: GameState, semt: SemtId, manager: Branch['manager'] = 'usta'): string | null {
  const l = branchLocked(s);
  if (l) return l;
  if (branches(s).some((b) => b.semt === semt)) return 'Bu semtte zaten şuben var';
  if (s.cash < SEMTLER[semt].cost * MANAGER[manager].setup) return 'Kasada yeterli para yok';
  return null;
}
/** Kuruluş bedeli: Kuzen Yusuf tadilatı kendi yapar */
export const openCost = (semt: SemtId, manager: Branch['manager']) => Math.round(SEMTLER[semt].cost * MANAGER[manager].setup);
export function openBranch(s: GameState, semt: SemtId, manager: Branch['manager']) {
  const d = SEMTLER[semt];
  const cost = openCost(semt, manager);
  addCash(s, -cost, 'sube', `${d.name} kuruluşu`);
  s.branches ??= [];
  s.branches.push({ id: uid(s, 'br'), semt, level: 1, condition: 100, openedDay: s.day, manager, price: d.price, lastMatches: 0, lastNet: 0, invested: cost });
  adjTrust(s, 3);
  log(s, `${d.name} açıldı! Müdür: ${MANAGER[manager].label}.`, 'good');
}
export const branchById = (s: GameState, id: string) => branches(s).find((b) => b.id === id);
export function canUpgradeBranch(s: GameState, b: Branch): string | null {
  if (b.level >= BRANCH_MAX_LEVEL) return 'En üst seviye';
  if (s.cash < branchUpgradeCost(b)) return 'Kasada yeterli para yok';
  return null;
}
export function upgradeBranch(s: GameState, b: Branch) {
  const c = branchUpgradeCost(b);
  addCash(s, -c, 'sube', `${SEMTLER[b.semt].name} büyütme`);
  b.level++;
  b.condition = 100;
  b.invested += c;
  log(s, `${SEMTLER[b.semt].name} ${b.level}. seviyeye çıktı: ${b.level === 2 ? 'ikinci saha' : 'kapalı saha ve kafe'}.`, 'good');
}
export function canMaintainBranch(s: GameState, b: Branch): string | null {
  if (b.condition >= 92) return 'Zaten iyi durumda';
  if (s.cash < BRANCH_MAINT) return 'Kasada yeterli para yok';
  return null;
}
export function maintainBranch(s: GameState, b: Branch) {
  addCash(s, -BRANCH_MAINT, 'bakim', `${SEMTLER[b.semt].name} bakımı`);
  b.condition = clamp(b.condition + 40, 0, 100);
  log(s, `${SEMTLER[b.semt].name} bakımı yapıldı.`, 'info');
}

export type BranchDeal = NonNullable<Branch['deal']>;
export const DEAL_IDS: BranchDeal[] = ['maas', 'yuzde', 'kira'];
export const DEALS: Record<BranchDeal, { label: string; short: string; desc: string }> = {
  maas: { label: 'Maaşlı müdür', short: 'Maaşlı', desc: 'Müdür sabit maaş alır. Kazanç da zarar da senin.' },
  yuzde: { label: 'Yüzdelik müdür', short: 'Yüzdelik', desc: 'Maaş yok; müdür cironun %18\'ini alır. Kendi cebi için çalıştığından sahayı daha çok doldurur, kasadan da daha az eksik çıkar.' },
  kira: { label: 'Kiraya verildi', short: 'Kirada', desc: 'İşletmeyi kiracıya devredersin: her gün sabit kira gelir, kira, maaş ve elektrik onda. Ama sahayı hor kullanır, bakım sende; ara sıra kirayı geciktirir.' },
};
export const YUZDE_PAY = 0.18;
export const YUZDE_EFF = 1.12;
export const KIRA_WEAR = 1.8;
export const DEAL_GAP = 7;
export const dealOf = (b: Branch): BranchDeal => b.deal ?? 'maas';

/** Bir günün beklenen sonucu (zar atmadan): doluluk, maç, ciro, gider */
function dayModel(semt: SemtId, manager: Branch['manager'], level: number, deal: BranchDeal, wd: number, condition: number, promo: boolean) {
  const d = SEMTLER[semt];
  const m = MANAGER[manager];
  const eff = m.eff * (deal === 'yuzde' ? YUZDE_EFF : 1);
  const raw = d.demand * WEEKDAY_DEMAND[wd] * (wd >= 4 ? d.weekendMul / 1.3 : 1) * (0.45 + condition / 180) * eff * (promo ? 1.22 : 1);
  const matches = branchSlots(level) * clamp(raw, 0.1, 1);
  const kantin = matches * 650 * (level >= 3 ? 1.3 : 1);
  const gross = matches * d.price * (promo ? 0.9 : 1) + kantin * 0.55;
  const fixed = d.rent * (1 + 0.6 * (level - 1)) + (deal === 'maas' ? m.wage : 0) + matches * 180;
  return { raw, gross, fixed };
}

/** Kiracının ödediği günlük kira: maaşlı düzende beklenen netin %60'ı */
export function leaseOf(semt: SemtId, level: number): number {
  return Math.max(1500, Math.round(expectedNet(semt, 'usta', level, 'maas') * 0.6 / 50) * 50);
}

/** Bakımlı şubenin haftalık ortalama günlük neti: zar atmadan */
export function expectedNet(semt: SemtId, manager: Branch["manager"] = "usta", level = 1, deal: BranchDeal = "maas"): number {
  if (deal === 'kira') return leaseOf(semt, level);
  let sum = 0;
  for (let wd = 0; wd < 7; wd++) {
    const x = dayModel(semt, manager, level, deal, wd, 100, false);
    sum += x.gross * (deal === 'yuzde' ? 1 - YUZDE_PAY : 1) - x.fixed;
  }
  return Math.round(sum / 7);
}

export function canSetDeal(s: GameState, b: Branch, deal: BranchDeal): string | null {
  if (dealOf(b) === deal) return 'Zaten bu düzende';
  if (b.dealDay !== undefined && s.day - b.dealDay < DEAL_GAP) return `Sözleşme ${DEAL_GAP - (s.day - b.dealDay)} gün sonra değişebilir`;
  return null;
}
export function setDeal(s: GameState, b: Branch, deal: BranchDeal) {
  const d = SEMTLER[b.semt];
  b.deal = deal;
  b.dealDay = s.day;
  log(s, deal === 'kira'
    ? `${d.name} kiraya verildi: günde ${money(leaseOf(b.semt, b.level))} kira gelecek.`
    : deal === 'yuzde'
      ? `${d.name}: müdürle yüzdelik anlaştın, cironun %${Math.round(YUZDE_PAY * 100)}'si onun.`
      : `${d.name}: müdür yeniden maaşa bağlandı.`, 'info');
}

/** Gece: her şubenin günü özetlenir */
export function branchesDailyClose(s: GameState) {
  for (const b of branches(s)) {
    const d = SEMTLER[b.semt];
    const deal = dealOf(b);
    if (deal === 'kira') {
      const lease = leaseOf(b.semt, b.level);
      if (chance(s, 0.07)) {
        b.leaseOwed = (b.leaseOwed ?? 0) + lease;
        log(s, `${d.name}: kiracı "yarın ikisini birden veririm" dedi, kira gecikti.`, 'warn');
        b.lastNet = 0;
      } else {
        const pay = lease + (b.leaseOwed ?? 0);
        b.leaseOwed = 0;
        addCash(s, pay, 'sube', `${d.name}: kiracıdan kira`);
        b.lastNet = pay;
      }
      b.lastMatches = Math.round(branchSlots(b.level) * 0.7);
      b.condition = clamp(b.condition - (1.2 + b.lastMatches * 0.25) * KIRA_WEAR, 0, 100);
      if (b.condition < 35) log(s, `${d.name}: kiracı sahayı yıpratmış (%${Math.round(b.condition)}). Bakım senin sorumluluğunda.`, 'warn');
      continue;
    }
    const m = MANAGER[b.manager];
    const wd = weekday(s.day);
    const promo = (b.promoDays ?? 0) > 0;
    const x = dayModel(b.semt, b.manager, b.level, deal, wd, b.condition, promo);
    const occ = clamp(x.raw * randRange(s, 0.8, 1.15), 0.1, 1);
    const matches = Math.round(branchSlots(b.level) * occ);
    const kantin = matches * 650 * (b.level >= 3 ? 1.3 : 1);
    let income = matches * b.price * (promo ? 0.9 : 1) + kantin * 0.55;
    if (promo) b.promoDays!--;
    if (b.manager === 'akraba' && chance(s, deal === 'yuzde' ? 0.05 : 0.12)) {
      const miss = Math.round(income * randRange(s, 0.1, 0.25));
      income -= miss;
      log(s, `${d.name}: kasada ${money(miss)} eksik çıktı. Yusuf "hesapta yanlışlık olmuş" diyor.`, 'warn');
    }
    const share = deal === 'yuzde' ? Math.round(income * YUZDE_PAY) : 0;
    const cost = d.rent * (1 + 0.6 * (b.level - 1)) + (deal === 'maas' ? m.wage : 0) + matches * 180;
    addCash(s, income, 'sube', `${d.name}: ${matches} maç`);
    addCash(s, -cost - share, 'sube', share ? `${d.name}: kira, elektrik, müdür payı` : `${d.name}: kira, müdür, elektrik`);
    b.lastMatches = matches;
    b.lastNet = Math.round(income - cost - share);
    b.condition = clamp(b.condition - (1.2 + matches * 0.25), 0, 100);
    if (b.condition < 35) log(s, `${d.name} bakımsız, takımlar şikâyetçi (%${Math.round(b.condition)}).`, 'warn');
    if (chance(s, 0.06)) queueEvent(s, 'sube_sorun', { id: b.id, name: d.name });
  }
}

/** Net duruma katkı: yatırımın yarısı, bakıma göre */
export const branchesValue = (s: GameState) => branches(s).reduce((a, b) => a + b.invested * 0.5 * (0.6 + b.condition / 250), 0);
