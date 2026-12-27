/**
 * Ritim: oyuncu uzun süre boş kalmasın. Bir oyun saati hiçbir şey olmazsa
 * kapı müşterisi, fırsat balonu ya da bir olay kartı çıkar.
 * Tezgâh: maç sırasında oynanan kantin servis oyununun sonucu.
 */
import { money, round } from '../format';
import { addCash, adjSat, adjTrust, log, queueEvent, uid } from '../helpers';
import { pick, rand, randInt, randRange } from '../rng';
import type { GameState, Missed, Vehicle } from '../types';
import { generateOffer } from '../content/cars';
import { carVisibleValue, galleryOpen, marketOpen } from './gallery';
import { rollRandomEvents } from '../events';
import { gainXp } from './career';
import { ek } from '../tr';
import { kantinciServes, onDuty } from './staff';

export type OppKind = 'acil_satici' | 'kola' | 'hurda' | 'sosyal' | 'cay';
export interface Opp { id: string; kind: OppKind; until: number; day: number; cost: number; gain: number }

/** Balon metni her gün değişsin: id'den sabit seçim */
const vary = (o: Opp, list: string[]) => list[[...o.id].reduce((a, c) => a + c.charCodeAt(0), o.day) % list.length];
export const OPP_INFO: Record<OppKind, { title: string; text: (o: Opp) => string }> = {
  acil_satici: { title: 'Acil satıcı', text: () => 'Biri arabasını hemen nakde çevirmek istiyor. Ucuza oto pazarına düşer.' },
  kola: { title: 'Toptancı', text: (o) => `${vary(o, ['Kola-su kolisi', 'Simit-poğaça siparişi', 'Çekirdek-cips kolisi', 'Ayran kasası'])} indirimde: ${money(o.cost)}. Bu akşam kantin cirosu %50 artar.` },
  hurda: { title: 'Hurdacı geçiyor', text: (o) => `Depodaki ${vary(o, ['eski jantlar ve aküler', 'sökülmüş egzozlar', 'kel lastikler', 'bakır kablolar'])}: ${money(o.gain)} nakit.` },
  sosyal: { title: 'İlanı paylaş', text: (o) => `Mahalle grubuna ilan at: ${money(o.cost)}. Bugün alıcılar daha sık uğrar.` },
  cay: { title: 'Esnaf çayı', text: () => 'Karşı dükkânda çay demlenmiş. Yarım saat otur, sohbet et: esnaf güveni +2.' },
};

const IDLE_LIMIT = 60; // oyun dakikası
const MAX_OPPS = 2;

export function ensure(s: GameState) {
  s.rhythm ??= { last: s.minute, day: s.day, opps: [], buyerDay: 0 };
  if (s.rhythm.day !== s.day) {
    s.rhythm.day = s.day;
    s.rhythm.last = s.minute;
    s.rhythm.opps = [];
    s.rhythm.door = 0;
    s.rhythm.forced = 0;
    s.rhythm.quiet = 0;
    s.rhythm.senaryo = 0;
    s.rhythm.kinds = [];
    s.rhythm.missed = undefined;
  }
  return s.rhythm;
}

/** Hızlı geçerken kaçan fırsatı say ve deftere yaz */
export function miss(s: GameState, k: keyof Missed, text: string) {
  const r = ensure(s);
  r.missed ??= {};
  r.missed[k] = (r.missed[k] ?? 0) + 1;
  log(s, `Sen yokken: ${text}`, 'warn');
}
export const missedToday = (s: GameState): Missed | undefined => (s.rhythm?.day === s.day ? s.rhythm.missed : undefined);

/** Oyuncu bir şey yaptı: boşta sayılmaz */
export function touch(s: GameState) {
  ensure(s).last = s.minute;
}

export const buyerBoostToday = (s: GameState) => (s.rhythm?.buyerDay === s.day || (s.rhythm?.boostUntil ?? 0) >= s.day ? 1.4 : 1);
export const liveOpps = (s: GameState) => (s.rhythm?.day === s.day ? s.rhythm.opps.filter((o) => o.until > s.minute) : []);

function listedCar(s: GameState) {
  if (!galleryOpen(s)) return null;
  const cars = s.gallery.vehicles.filter((v) => v.status === 'stokta' && v.listPrice && !v.deposit);
  return cars.length ? pick(s, cars) : null;
}

function spawnOpp(s: GameState) {
  if (s.day === 1) return false; // ilk gün sakin: yalnız saha ve günün kararı
  const r = ensure(s);
  const kinds: OppKind[] = ['kola', 'hurda', 'cay'];
  if (galleryOpen(s) && s.minute < 16 * 60) kinds.push('sosyal');
  if (marketOpen(s) && s.minute < 18 * 60 && s.day <= 27) kinds.push('acil_satici');
  const have = new Set([...r.opps.map((o) => o.kind), ...(r.kinds ?? [])]);
  const free = kinds.filter((k) => !have.has(k));
  if (!free.length) return false;
  const kind = pick(s, free);
  const sn = s.season ?? 1;
  const o: Opp = {
    id: uid(s, 'op'),
    kind,
    day: s.day,
    until: s.minute + randInt(s, 3, 5) * 30,
    cost: kind === 'kola' ? 1200 : kind === 'sosyal' ? 800 : 0,
    gain: kind === 'hurda' ? round(randRange(s, 700, 1800) * (1 + 0.2 * (sn - 1)), 50) : 0,
  };
  r.opps.push(o);
  r.kinds = [...(r.kinds ?? []), kind];
  return true;
}

/** Kapıya gelen müşterinin teklif kartı */
export function doorCard(s: GameState, v: Vehicle, buyer: string, randevu = false) {
  const visible = carVisibleValue(v);
  const list = v.listPrice!;
  queueEvent(s, 'kapi_musterisi', {
    carId: v.id,
    buyer,
    // randevu alıp gelen ciddi alıcıdır: daha iyi teklif eder
    offer: round(list * (randevu ? randRange(s, 0.92, 0.97) : randRange(s, 0.84, 0.91)), 1000),
    counter: list,
    p: list <= visible * 1.03 ? 0.45 : list <= visible * 1.08 ? 0.3 : 0.15,
    ...(randevu ? { randevu } : {}),
  });
}

/** Her yarım saat sınırında (gün içinde) */
export function rhythmTick(s: GameState, fastForward: boolean) {
  const r = ensure(s);
  r.opps = r.opps.filter((o) => o.until > s.minute);
  if (s.activeEvent || s.eventQueue.length || s.negotiation) {
    r.last = s.minute;
    return;
  }
  if (s.minute - r.last < IDLE_LIMIT || s.minute < 9 * 60 || s.minute > 23 * 60) return;
  r.last = s.minute;
  const v = s.minute >= 10 * 60 && s.minute <= 19 * 60 + 30 ? listedCar(s) : null;
  const x = rand(s);
  // hızlı geçerken: kapıya gelen müşteri ve balon fırsatları kaçar, günün kartı yine çıkar
  if (fastForward) {
    if (v && s.day >= 2 && x < 0.55 && (r.door ?? 0) < 1 && !s.randevu) {
      r.door = (r.door ?? 0) + 1;
      miss(s, 'kapi', `${v.title} için kapıya müşteri geldi, kimseyi bulamayınca gitti.`);
    } else if (x < 0.8) {
      if (r.opps.length < MAX_OPPS && spawnOpp(s)) {
        const o = r.opps.pop()!;
        miss(s, 'firsat', `"${OPP_INFO[o.kind].title}" fırsatı vardı, kaçtı.`);
      }
    } else if ((r.forced ?? 0) < 1) {
      r.forced = (r.forced ?? 0) + 1;
      rollRandomEvents(s, true);
    }
    return;
  }
  if (v && s.day >= 2 && x < 0.55 && (r.door ?? 0) < 1 && !s.randevu) {
    r.door = (r.door ?? 0) + 1;
    doorCard(s, v, pick(s, ['Selim Bey', 'Aysel Hanım', 'Burak', 'Hasan Usta', 'Gökhan', 'Fadime Teyze', 'Onur', 'Mert']));
  } else if (x < 0.8 && r.opps.length < MAX_OPPS && spawnOpp(s)) {
    /* balon çıktı */
  } else if ((r.forced ?? 0) < 1) {
    // olay havuzundan bir kart zorla (günde bir)
    r.forced = (r.forced ?? 0) + 1;
    rollRandomEvents(s, true);
  } else if (r.opps.length < MAX_OPPS) spawnOpp(s);
}

export function canTakeOpp(s: GameState, id: string): string | null {
  const o = liveOpps(s).find((x) => x.id === id);
  if (!o) return 'Fırsat kaçtı';
  if (o.kind !== 'kola' && s.cash < o.cost) return 'Kasada yeterli para yok';
  if (o.kind === 'acil_satici' && s.gallery.offers.length >= 6) return 'Oto pazarı dolu';
  return null;
}

/** Fırsatı al; harcanan dakikayı döndürür */
export function takeOpp(s: GameState, id: string): number {
  const r = ensure(s);
  const o = r.opps.find((x) => x.id === id)!;
  r.opps = r.opps.filter((x) => x.id !== id);
  r.last = s.minute;
  switch (o.kind) {
    case 'acil_satici': {
      const off = generateOffer(s);
      const visible = carVisibleValue(off.vehicle);
      off.sellerType = 'acil';
      off.ask = round(visible * randRange(s, 0.84, 0.9), 1000);
      off.reservation = round(visible * randRange(s, 0.74, 0.8), 1000);
      off.expiresDay = s.day;
      off.acceptsSenet = false;
      off.blurb = 'Bugün nakit lazım, akşama kadar buradayım.';
      s.gallery.offers.unshift(off);
      log(s, `Acil satıcı: ${off.vehicle.title} ${ek(money(off.ask), 'e')} oto pazarında. Bugün son.`, 'good');
      return 0;
    }
    case 'kola':
    case 'hurda':
    case 'cay': {
      // gerçek seçim: balon bir karar kartı açar
      const evening = s.pitch.slots.filter((x) => x.hour >= 18 && (x.status === 'rezerve' || x.status === 'oynaniyor')).length;
      queueEvent(s, `balon_${o.kind}`, { cost: o.cost, gain: o.gain, text: OPP_INFO[o.kind].text(o), evening });
      return 0;
    }
    case 'sosyal':
      addCash(s, -o.cost, 'diger', 'Mahalle grubuna ilan');
      r.buyerDay = s.day;
      log(s, 'İlan mahalle grubunda dönüyor: bugün alıcılar daha sık uğrar.', 'good');
      return 0;
  }
  return 0;
}

// ───────────── tezgâh ─────────────
export const TEZGAH_SECONDS = 20;
export const TEZGAH_MAX = 30;
/** Oyuncu gecede en çok iki yoğun maçta tezgâha geçer; her seferinde daha çok kazandırır */
export const TEZGAH_PER_NIGHT = 2;
export const TEZGAH_RUSH = 1.5;

/** Bu gece oyuncunun kendisi kaç maçta tezgâhtaydı */
export const tezgahTaken = (s: GameState) => s.pitch.slots.filter((x) => x.tezgah === true).length;
export function tezgahSlot(s: GameState) {
  return s.pitch.slots.find((x) => x.status === 'oynaniyor' && !x.tezgah) ?? null;
}
export function canTezgah(s: GameState): string | null {
  if (!s.pitch.slots.some((x) => x.status === 'oynaniyor')) return 'Şu an maç yok';
  if (!tezgahSlot(s)) return 'Bu maçta tezgâha geçtin';
  if (tezgahTaken(s) >= TEZGAH_PER_NIGHT) return 'Bu akşamın yoğun saatleri bitti';
  return null;
}
/** Sipariş başına net kazanç (kantincinin olağan satışı) */
export function tezgahUnit(s: GameState) {
  // o günün saha cirosuna bağlı: iyi bir tezgâh akşamın %10–20'si kadar getirir
  const pot = s.pitch.slots.filter((x) => x.status === 'oynaniyor' || x.status === 'oynandi' || x.status === 'rezerve').reduce((a, x) => a + x.price, 0);
  const k = s.pitch.facilities.kantin;
  return Math.max(30, Math.round(pot * 0.006 * (1 + 0.2 * (Math.min(k.level, 3) - 1))));
}
/** Oyuncu tezgâhtayken: yoğun saat, sipariş başına daha çok */
export const tezgahRushUnit = (s: GameState) => Math.round(tezgahUnit(s) * TEZGAH_RUSH);

/** Maç biterken: oyuncu tezgâha geçmediyse kantinci kendisi satar */
export function kantinciShift(s: GameState, slot: { tezgah?: boolean | 'k' }) {
  if (slot.tezgah) return;
  const x = onDuty(s, 'kantinci');
  if (!x) return;
  slot.tezgah = 'k';
  const n = kantinciServes(x);
  const amount = n * tezgahUnit(s);
  addCash(s, amount, 'kantin', `Tezgâh (${x.name}) · ${n} sipariş`);
}
export function doTezgah(s: GameState, served: number, best: number) {
  const slot = tezgahSlot(s)!;
  slot.tezgah = true;
  touch(s);
  served = Math.max(0, Math.min(TEZGAH_MAX, Math.floor(served)));
  best = Math.max(0, Math.min(served, Math.floor(best)));
  const amount = Math.round(served * tezgahRushUnit(s) * (1 + Math.min(best, 10) * 0.05));
  if (amount > 0) addCash(s, amount, 'kantin', `Tezgâh · ${served} sipariş`);
  adjSat(s, Math.min(2, served / 8) + (best >= 8 ? 3 : 0));
  gainXp(s, Math.floor(served / 2));
  log(s, served ? `Tezgâhta ${served} sipariş yetiştirdin (en uzun seri ${best}): +${money(amount)}.${best >= 8 ? ' Müşteriler hizmete bayıldı: memnuniyet +3.' : ''}` : 'Tezgâhta kimseye yetişemedin; müşteriler söylendi.', served ? 'good' : 'warn');
}

/** Bot için: kapı müşterisine ne demeli */
export const doorOfferFair = (s: GameState, ctx: { carId: string; offer: number }) => {
  const v = s.gallery.vehicles.find((x) => x.id === ctx.carId);
  return !!v && ctx.offer >= carVisibleValue(v) * 0.95;
};
