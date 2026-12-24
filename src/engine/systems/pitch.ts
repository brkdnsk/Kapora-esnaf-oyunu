import * as ajanda from './ajanda';
import { demandMul as districtDemand, kantinMul as districtKantin, noLateHour, refPrice } from './tasinma';
import { macSkor } from './skor';
import { BAL, DAY_END, HOUR_DEMAND, MAINTENANCE, MATCH_HOURS, UPGRADES, WEEKDAY_DEMAND } from '../constants';
import { miniDemandMul } from './mini';
import { cupDemandMul } from './kupa';
import { kantinciShift, miss } from './rhythm';
import { hourLabel, money, round } from '../format';
import { addCash, adjSat, clamp, log, queueEvent, weekday } from '../helpers';
import { bekciWear, kantinFactor, sosyalMul, wearFactor } from './staff';
import { gearAfterMatch } from './malzeme';
import { kantinBoost } from './business';
import { diff } from '../difficulty';
import { chance, pick, rand, randRange } from '../rng';
import type { FacilityKey, GameState, PitchSlot, Team } from '../types';
import * as tesis from './tesis';
import { ek } from '../tr';
import { menuDailyClose, menuMatchSales } from './kantin';
import * as takim from './takim';
import * as mevsim from './mevsim';
import * as abone from './abone';
import { LIG_KANTIN_MUL, ligDemandMul, ligMorning, ligPlayed } from './lig';

const TEAM_A = ['Sanayi', 'Çarşı', 'Mahalle', 'Esnaf', 'Kuyumcular', 'Muhtarlık', 'Belediye', 'Öğretmenler', 'Yazılımcılar', 'Kasaplar', 'Pazarcılar', 'Emlakçılar', 'Lise 2009', 'Hastane', 'Sigortacılar', 'Kargocular', 'Berberler', 'Çaycılar'];
const TEAM_B = ['Spor', 'Gücü', 'FK', 'United', 'Veteranlar', 'Yıldızları', 'SK', 'Kartalları'];
export const CAPTAINS = ['Murat', 'Emre', 'Serkan', 'Hakan', 'Volkan', 'Okan', 'Tolga', 'Kerem', 'Onur', 'Cem', 'Uğur', 'Barış', 'Selim', 'Taner', 'Ferhat', 'Sinan', 'Erdem', 'Gökhan'];

/** Arayan takım: çoğunlukla tanıdık mahalle takımı, arada yabancı bir takım */
export function randomTeam(s: GameState): { name: string; captain: string; reliability: number; team?: Team } {
  const t = takim.callerTeam(s);
  if (t) return { name: t.name, captain: t.captain, reliability: t.reliability, team: t };
  return {
    name: `${pick(s, TEAM_A)} ${pick(s, TEAM_B)}`,
    captain: pick(s, CAPTAINS),
    reliability: randRange(s, 0.62, 0.95),
  };
}

export function slotAt(s: GameState, hour: number): PitchSlot | undefined {
  return s.pitch.slots.find((x) => x.hour === hour);
}

export function facilityScore(s: GameState, key: FacilityKey) {
  const f = s.pitch.facilities[key];
  return clamp(f.condition + (f.level - 1) * 15 + (f.step ?? 0) * 1.5, 0, 110);
}

/** 0..100 saha kalitesi */
export function quality(s: GameState) {
  return Math.min(100,
    facilityScore(s, 'zemin') * 0.4 +
    facilityScore(s, 'isik') * 0.2 +
    facilityScore(s, 'soyunma') * 0.25 +
    facilityScore(s, 'kantin') * 0.15 +
    tesis.qualityBonus(s)
  );
}

export function demand(s: GameState, hour: number, price = s.pitch.basePrice) {
  const priceF = Math.pow(refPrice(s) / price, 1.6);
  const qualityF = 0.45 + (quality(s) / 100) * 0.8 + (s.satisfaction - 50) / 200;
  const daytime = hour < 19 && weekday(s.day) >= 5 ? 1.5 : 1; // hafta sonu öğleden sonra da top oynanır
  return WEEKDAY_DEMAND[weekday(s.day)] * (HOUR_DEMAND[hour] ?? 1) * daytime * priceF * Math.max(0.2, qualityF) * tesis.demandMul(s, hour) * mevsim.demandMul(s, hour) * miniDemandMul(s) * cupDemandMul(s) * ajanda.demandMul(s, hour) * ligDemandMul(s) * sosyalMul(s) * districtDemand(s, weekday(s.day));
}

export function emptySlot(hour: number, price: number): PitchSlot {
  return { hour, price, status: 'bos', teamId: null, teamName: '', captain: '', regular: false, reliability: 0.8, deposit: 0, cancelChecked: false, callPending: false, lig: undefined };
}

export function bookSlot(
  s: GameState,
  hour: number,
  t: { name: string; captain: string; reliability: number; price: number; deposit?: number; team?: Team },
) {
  const slot = slotAt(s, hour);
  if (!slot) return;
  slot.status = 'rezerve';
  slot.teamName = t.name;
  slot.captain = t.captain;
  slot.reliability = t.reliability;
  // mahalle takımının huyu fiyata yansır (pazarlıkçı indirim ister, titiz fazla öder)
  slot.price = t.team && !t.team.regular ? round(t.price * takim.priceMul(t.team), 100) : t.price;
  slot.deposit = t.deposit ?? 0;
  slot.teamId = t.team?.id ?? null;
  slot.regular = !!t.team?.regular;
  slot.callPending = false;
  slot.cancelChecked = false;
  slot.lig = undefined;
  if (slot.deposit > 0) addCash(s, slot.deposit, 'saha', `${t.name} kapora`);
}

export function freeSlot(slot: PitchSlot) {
  Object.assign(slot, emptySlot(slot.hour, slot.price), { status: 'bos' });
}

export function teamOf(s: GameState, slot: PitchSlot) {
  return slot.teamId ? s.pitch.teams.find((t) => t.id === slot.teamId) : undefined;
}

/** Gündüz saatleri: ek tesislerin toplam seviyesi bu eşiklere varınca açılır */
export const DAY_HOUR_NEED: Record<number, number> = { 18: 2, 17: 5, 16: 9 };
export const DAY_HOURS = [16, 17, 18];
export const extraLevels = (s: GameState) => tesis.EXTRA_KEYS.reduce((a, k) => a + tesis.lv(s, k), 0);
/** Bugün açık maç saatleri. Okul hafta içi 16:00'yı, turnuva günü öğleden sonrayı kullanır. */
export function openHours(s: GameState) {
  const n = extraLevels(s);
  const wd = weekday(s.day);
  const t = s.pitch.daytime?.tournament;
  const cup = !!t && t.day === s.day && !t.done;
  const day = DAY_HOURS.filter((h) => n >= DAY_HOUR_NEED[h] && !(cup && h < 18) && !(h === 16 && wd <= 4 && tesis.lv(s, 'okul') > 0));
  return [...day, ...(noLateHour(s) ? MATCH_HOURS.filter((h) => h < 23) : MATCH_HOURS)];
}
/** Henüz açılmamış ilk gündüz saati ve eksik seviye (arayüzde ipucu) */
export function nextDayHour(s: GameState) {
  const n = extraLevels(s);
  const h = [...DAY_HOURS].reverse().find((x) => n < DAY_HOUR_NEED[x]);
  return h === undefined ? null : { hour: h, need: DAY_HOUR_NEED[h] - n };
}

/** Gün başında slotları üret, sabit takımları yaz. */
export function generateSlots(s: GameState) {
  const wd = weekday(s.day);
  s.pitch.slots = openHours(s).map((h) => emptySlot(h, s.pitch.basePrice));
  for (const team of s.pitch.teams) {
    if (team.active && team.regular && team.weekday === wd) {
      bookSlot(s, team.hour, { name: team.name, captain: team.captain, reliability: team.reliability, price: team.price, team });
    }
  }
  ligMorning(s);
  abone.morningCheck(s);
}

export function lightCost(s: GameState) {
  const l = s.pitch.facilities.isik.level;
  return BAL.lightCostPerMatch * (l >= 3 ? 0.45 : l >= 2 ? 0.6 : 1) * (s.pitch.led && l < 3 ? 0.75 : 1) * (1 - (s.pitch.facilities.isik.step ?? 0) * 0.02);
}

function startMatch(s: GameState, slot: PitchSlot) {
  slot.status = 'oynaniyor';
  if (slot.hour >= 19) addCash(s, -lightCost(s), 'fatura', `Aydınlatma ${hourLabel(slot.hour)}`);
  if ((s.cooldowns.eksik_oyuncu ?? 0) <= s.day && chance(s, 0.09)) {
    s.cooldowns.eksik_oyuncu = s.day + 8;
    queueEvent(s, 'eksik_oyuncu', { hour: slot.hour });
  }
  const zemin = s.pitch.facilities.zemin.condition;
  if (zemin < 45 && chance(s, ((45 - zemin) / 220) * tesis.injuryMul(s))) {
    // aynı kart her akşam gelmesin: arada sakatlık yalnız deftere düşer
    if ((s.cooldowns.sakatlik ?? 0) <= s.day) {
      s.cooldowns.sakatlik = s.day + 6;
      queueEvent(s, 'sakatlik', { hour: slot.hour });
    } else {
      adjSat(s, -2);
      log(s, `Yine sakatlık: zemin %${Math.round(zemin)}. Bakım yapılmadıkça sürer.`, 'warn');
    }
  }
}

function endMatch(s: GameState, slot: PitchSlot) {
  slot.status = 'oynandi';
  const due = Math.max(0, slot.price - slot.deposit);
  let paid = slot.deposit;
  const team = teamOf(s, slot);
  const lateP = (1 - slot.reliability) * (slot.regular ? 0.25 : 0.32) * takim.lateMul(team);
  if (due > 0 && (s.cooldowns.haftaya_vereyim ?? 0) <= s.day && chance(s, lateP)) {
    s.cooldowns.haftaya_vereyim = s.day + 5;
    queueEvent(s, 'haftaya_vereyim', { hour: slot.hour, amount: due, team: slot.teamName, captain: slot.captain });
  } else {
    addCash(s, due, 'saha', `${slot.teamName} · ${hourLabel(slot.hour)} maçı`);
    paid = due;
  }
  // kantin
  const k = s.pitch.facilities.kantin;
  const gross = BAL.kantinPerMatch[Math.min(k.level, 3)] * (0.35 + 0.65 * (k.condition / 100)) * (s.pitch.kantinBoostDays > 0 ? 1.5 : 1) * kantinFactor(s) * kantinBoost(s) * tesis.kantinMul(s) * takim.kantinMul(team) * mevsim.kantinMul(s) * ajanda.kantinMul(s) * (slot.lig !== undefined ? LIG_KANTIN_MUL : 1) * (1 + (k.step ?? 0) * 0.02) * districtKantin(s) * randRange(s, 0.7, 1.3);
  const kantinNet = gross * (1 - BAL.kantinCostRatio);
  addCash(s, kantinNet, 'kantin', `Kantin · ${hourLabel(slot.hour)}`);
  const bilet = tesis.tribuneIncome(s);
  if (bilet > 0) addCash(s, bilet, 'saha', `Tribün bileti · ${hourLabel(slot.hour)}`);
  const hizmet = Math.round(tesis.serviceIncome(s));
  if (hizmet > 0) addCash(s, hizmet, 'saha', `Tesis hizmetleri (havlu, park, video) · ${hourLabel(slot.hour)}`);
  menuMatchSales(s);
  gearAfterMatch(s, slot.hour);
  tesis.extrasMatchWear(s);
  if (slot.lig !== undefined) ligPlayed(s, slot.lig, Math.round(paid + kantinNet));
  // yıpranma
  const f = s.pitch.facilities;
  const w = wearFactor(s) * takim.wearMul(team) * mevsim.wearMul(s) * bekciWear(s);
  f.zemin.condition = clamp(f.zemin.condition - 1.3 * w, 0, 100);
  f.soyunma.condition = clamp(f.soyunma.condition - 1.1 * w, 0, 100);
  f.isik.condition = clamp(f.isik.condition - 0.5 * w, 0, 100);
  f.kantin.condition = clamp(f.kantin.condition - 1.6, 0, 100);
  // memnuniyet sahanın kalitesine doğru kayar
  const q = quality(s);
  // pahalı ama kötü saha: fiyat/kalite farkı memnuniyeti yer (2.500 ₺ ve kalite 50 denge)
  const overprice = Math.max(0, slot.price / refPrice(s) - 1) * 40 - Math.max(0, q - 50) * 0.5;
  adjSat(s, (q - s.satisfaction) * 0.05 - Math.max(0, overprice) * 0.05);
  if (team) {
    takim.afterMatch(s, team, (q - 55) / 12 - Math.max(0, overprice) / 10);
    if (slot.lig === undefined) takim.afterScore(s, team, macSkor(s, slot));
    abone.played(team);
    abone.afterMatch(s, team, slot);
    if (team.satisfaction < 25 && team.active) {
      team.active = false;
      log(s, overprice > 8 ? `${team.name} "bu paraya bu saha olmaz" deyip başka sahaya geçti.` : `${team.name} "saha bakımsız" diyip başka sahaya geçti.`, 'bad');
    }
  }
}

export const CANCEL_CARD_GAP = 5;
/** Kart açılmayan iptal: oyuncunun kuralına göre tek satırla çözülür */
export function autoCancel(s: GameState, slot: PitchSlot) {
  const name = slot.teamName;
  const team = teamOf(s, slot);
  if (slot.deposit) addCash(s, -slot.deposit, 'saha', `${name} kapora iadesi`);
  if ((s.pitch.cancelRule ?? 'bul') === 'bul' && chance(s, clamp(0.25 + demand(s, slot.hour) * 0.25, 0.2, 0.75))) {
    const t = randomTeam(s);
    freeSlot(slot);
    bookSlot(s, slot.hour, { ...t, price: round(s.pitch.basePrice * 0.9, 100) });
    log(s, `${name} ${hourLabel(slot.hour)} maçını iptal etti; telefonla yerine ${t.name} bulundu.`, 'info');
    return;
  }
  slot.status = 'iptal';
  if (team) team.satisfaction = clamp(team.satisfaction + 4, 0, 100);
  log(s, `${name} ${hourLabel(slot.hour)} maçını iptal etti${s.pitch.cancelRule === 'kabul' ? ', hayırlısı dedin' : ', yerine takım bulunamadı'}.`, 'warn');
}

/** Her tam saatte çağrılır (H = 9..24) */
export function pitchHourly(s: GameState, H: number) {
  for (const slot of s.pitch.slots) {
    if (slot.hour === H + 2 && slot.status === 'rezerve' && !slot.cancelChecked) {
      slot.cancelChecked = true;
      const p = (1 - slot.reliability) * 0.5 + (s.pitch.rainTonight ? 0.15 : 0);
      if (!chance(s, p)) continue;
      // aynı kart her akşam gelmesin: 5 günde bir karar, arada oyuncunun kuralı işler (kart diyeti)
      if (s.day - (s.pitch.cancelCardDay ?? -99) >= CANCEL_CARD_GAP) {
        s.pitch.cancelCardDay = s.day;
        queueEvent(s, 'son_dakika_iptal', { hour: slot.hour });
      } else autoCancel(s, slot);
    }
  }
  for (const slot of s.pitch.slots) if (slot.hour === H - 1 && slot.status === 'oynaniyor') { kantinciShift(s, slot); endMatch(s, slot); }
  for (const slot of s.pitch.slots) {
    if (slot.hour === H && slot.status === 'rezerve') startMatch(s, slot);
    if (slot.hour === H + 1 && slot.status === 'bos' && !slot.callPending && H >= 15 && chance(s, 0.1 * demand(s, slot.hour))) {
      const t = randomTeam(s);
      bookSlot(s, slot.hour, { ...t, price: round(s.pitch.basePrice * 0.9, 100) });
      log(s, `Kapıdan takım geldi: ${t.name} ${ek(hourLabel(slot.hour), 'i')} indirimli tuttu.`, 'good');
    }
  }
}

/** Her yarım saatte: telefon / WhatsApp rezervasyonları */
export function pitchHalfHourly(s: GameState) {
  if (s.minute < 9 * 60 || s.minute > 21 * 60) return;
  for (const slot of s.pitch.slots) {
    if (slot.hour * 60 < s.minute + 60) continue;
    const p = BAL.bookingBaseChance * diff(s).bookingMul * demand(s, slot.hour);
    if (slot.status === 'rezerve') {
      // saat dolu: arayan olsaydı geri çevrilecekti. Beklenen değer biriktirilir, zar atılmaz.
      if (s.pitch.turned?.day !== s.day) s.pitch.turned = { day: s.day, exp: 0 };
      s.pitch.turned.exp += Math.min(1, p);
      continue;
    }
    if (slot.status !== 'bos' || slot.callPending) continue;
    if (!chance(s, p)) continue;
    const t = randomTeam(s);
    const policy = s.pitch.bookingPolicy ?? 'yaz';
    if (rand(s) < 0.5 || policy === 'yaz') {
      bookSlot(s, slot.hour, { ...t, price: s.pitch.basePrice });
      log(s, `Rezervasyon: ${t.name} → ${hourLabel(slot.hour)}`, 'good');
    } else if (policy === 'kapora') {
      if (chance(s, 0.72)) {
        bookSlot(s, slot.hour, { ...t, price: s.pitch.basePrice, deposit: BAL.depositAmount, reliability: Math.min(0.97, t.reliability + 0.08) });
        log(s, `${t.name} kaporayı attı, ${hourLabel(slot.hour)} kesin.`, 'good');
      } else log(s, `${t.name} kapora deyince vazgeçti.`, 'warn');
    } else if (s.rhythm?.ff) {
      // "sor" dedin ama telefonun başında kimse yok
      miss(s, 'telefon', `${t.name} ${hourLabel(slot.hour)} için aradı, telefon açılmadı.`);
    } else {
      slot.callPending = true;
      queueEvent(s, 'rezervasyon_talebi', { hour: slot.hour, team: t.name, captain: t.captain, rel: t.reliability, price: s.pitch.basePrice, teamId: t.team?.id });
    }
  }
}

/**
 * Fiyat ekranı için tahmin: bu fiyatta akşam saatlerinin dolma oranı ve akşam geliri.
 * Telefon rezervasyonları 09:00'dan maç saatinden bir saat öncesine kadar yarım saatte bir gelir.
 */
export function estimate(s: GameState, price = s.pitch.basePrice) {
  let fill = 0;
  let income = 0;
  const now = Math.max(s.minute, 9 * 60);
  for (const h of MATCH_HOURS) {
    const slot = s.pitch.slots.find((x) => x.hour === h);
    if (slot && slot.status !== 'bos' && slot.status !== 'iptal') {
      fill += 1;
      income += slot.price;
      continue;
    }
    if (slot?.status === 'iptal') continue;
    const p = Math.min(0.95, BAL.bookingBaseChance * diff(s).bookingMul * demand(s, h, price));
    const tries = Math.max(0, Math.floor((h * 60 - 60 - now) / 30));
    const walkIn = Math.min(0.5, 0.1 * demand(s, h, price));
    const q = 1 - Math.pow(1 - p, tries) * (1 - walkIn);
    fill += q;
    income += q * price;
  }
  return { fill: fill / MATCH_HOURS.length, income: Math.round(income) };
}

/** Bugün dolu diye kaçan tahmini takım sayısı */
export function turnedToday(s: GameState) {
  return s.pitch.turned?.day === s.day ? Math.floor(s.pitch.turned.exp) : 0;
}

export function pitchDailyClose(s: GameState) {
  const f = s.pitch.facilities;
  const w = wearFactor(s);
  f.zemin.condition = clamp(f.zemin.condition - 0.6 * w, 0, 100);
  f.soyunma.condition = clamp(f.soyunma.condition - 0.5 * w, 0, 100);
  f.isik.condition = clamp(f.isik.condition - 0.3, 0, 100);
  if (s.pitch.kantinBoostDays > 0) s.pitch.kantinBoostDays--;
  menuDailyClose(s);
  tesis.extrasDailyClose(s);
  s.pitch.curfewTonight = false;
  s.pitch.rainTonight = false;
}

// ---- oyuncu aksiyonları ----
export const PRICE_MIN = 1800;
export const PRICE_MAX = 4200;

export function canMaintain(s: GameState, key: FacilityKey): string | null {
  const m = MAINTENANCE[key];
  if (s.pitch.facilities[key].condition >= 98) return 'Zaten iyi durumda';
  if (s.cash < m.cost) return 'Kasada yeterli para yok';
  if (key === 'zemin' && s.minute + m.minutes > 18 * 60 + 30) return 'Akşam maç saatinde zemin bakımı olmaz';
  if (s.minute + m.minutes > DAY_END) return 'Gün bitiyor';
  return null;
}

export function doMaintain(s: GameState, key: FacilityKey): number {
  const m = MAINTENANCE[key];
  addCash(s, -m.cost, 'bakim', `${m.label}`);
  const f = s.pitch.facilities[key];
  f.condition = clamp(f.condition + m.gain, 0, 100);
  log(s, `${m.label} yapıldı (${money(m.cost)}).`, 'info');
  return m.minutes;
}

export function canUpgrade(s: GameState, key: FacilityKey): string | null {
  if (s.pitch.facilities[key].level >= 3) return 'En üst seviye';
  if (s.cash < upgradeCost(s, key)) return 'Kasada yeterli para yok';
  return null;
}

/** Sv.1→2 listedeki fiyat, Sv.2→3 bunun 1,8 katı */
export function upgradeCost(s: GameState, key: FacilityKey) {
  return Math.round(UPGRADES[key].cost * (s.pitch.facilities[key].level >= 2 ? 1.8 : 1));
}
export const upgradeLabel = (s: GameState, key: FacilityKey) => (s.pitch.facilities[key].level >= 2 ? UPGRADES3[key] : UPGRADES[key].label);
const UPGRADES3: Record<FacilityKey, string> = { zemin: 'FIFA onaylı hibrit çim', isik: 'Turnuva aydınlatması', soyunma: 'Lüks soyunma, dolaplar', kantin: 'Kafe-kantin, oturma alanı' };

export function doUpgrade(s: GameState, key: FacilityKey) {
  const u = UPGRADES[key];
  const label = upgradeLabel(s, key);
  addCash(s, -upgradeCost(s, key), 'yatirim_tesis', label);
  const f = s.pitch.facilities[key];
  f.level += 1;
  f.condition = 100;
  adjSat(s, 4);
  void u;
  log(s, `Yatırım: ${label} tamam!`, 'good');
}
