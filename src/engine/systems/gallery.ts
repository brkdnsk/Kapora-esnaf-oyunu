import { rememberSale } from './life';
import { districtOf } from './tasinma';
import { BAL } from '../constants';
import { money, round } from '../format';
import { addCash, adjTrust, log, queueEvent } from '../helpers';
import { chance, gauss, pick, randRange } from '../rng';
import type { CarOffer, GameState, Vehicle } from '../types';
import { generateOffer, generateVehicle } from '../content/cars';
import { diff } from '../difficulty';
import { buyerBoost, expertiseDiscount, repairDiscount } from './business';
import { perkBuyers, perkExpertise } from './career';
import { buyerBoostToday } from './rhythm';
import { buyerMul as ajandaBuyer } from './ajanda';
import { buyerMul as koleksiyonBuyer, maybeNadir } from './koleksiyon';
import type { Defect } from '../types';
import { ek } from '../tr';
import { bekciBuyer, sosyalMul } from './staff';

/** Lastikçi varsa sanayi ve ekspertiz ucuzlar */
export const expertisePrice = (s: GameState) => round(BAL.expertiseCost * expertiseDiscount(s) * perkExpertise(s), 50);
export const repairPrice = (s: GameState, d: Defect) => round(d.repairCost * repairDiscount(s) * (s.rhythm?.parts ? 0.8 : 1), 500);

const CONSIGNORS = ['Halil Bey', 'Sibel Hanım', 'Orhan Amca', 'Ferda Hanım', 'Kenan', 'Zeki Usta'];
const BUYERS = ['Kadir Bey', 'Recep Usta', 'Nurcan Hanım', 'Tarık', 'Hilmi Amca', 'Seda Hanım', 'Ercan', 'Yusuf Hoca', 'Melih', 'İsmail Abi', 'Cengiz', 'Derya Hanım'];
export const ARCHETYPES = {
  pazarlikci: { label: 'Pazarlıkçı', offer: [0.85, 0.9], max: [0.94, 0.98], patience: 5, mood: 4, concession: 0.25 },
  aceleci: { label: 'Aceleci', offer: [0.9, 0.95], max: [0.96, 1.0], patience: 2, mood: 2, concession: 0.5 },
  supheci: { label: 'Şüpheci', offer: [0.87, 0.92], max: [0.95, 0.99], patience: 3, mood: 2, concession: 0.35 },
  takasci: { label: 'Takasçı', offer: [0.9, 0.95], max: [0.97, 1.02], patience: 4, mood: 3, concession: 0.35 },
} as const;
export type Archetype = keyof typeof ARCHETYPES;

/** Panel kararı: ilk iki gün yalnız saha; dayın galeriyi 3. gün devreder */
export const GALLERY_DAY = 3;
export const galleryOpen = (s: GameState) => s.day >= GALLERY_DAY || (s.season ?? 1) > 1;
/** Oto pazarı (al-sat) bir hafta sonra açılır: ilk hafta yalnız sedan satılır, saha öğrenilir */
export const MARKET_DAY = 8;
export const marketOpen = (s: GameState) => s.day >= MARKET_DAY || (s.season ?? 1) > 1 || !!s.gallery.market;

export const carById = (s: GameState, id: string) => s.gallery.vehicles.find((v) => v.id === id);
export const stockCount = (s: GameState) => s.gallery.vehicles.filter((v) => v.status !== 'satildi').length;

/** Oyuncunun bildiği değer: kusursuz değer − bilinen kusurlar */
/** Alıcı 11:00, 14:00, 17:00'de uğrar: her kontrolde gelme ihtimali */
export function buyerCheckChance(s: GameState, v: Vehicle, price: number) {
  const ratio = price / carVisibleValue(v);
  return 0.26 * diff(s).buyerMul * districtOf(s).buyer * buyerBoost(s) * perkBuyers(s) * buyerBoostToday(s) * ajandaBuyer(s) * koleksiyonBuyer(s) * sosyalMul(s) * bekciBuyer(s) * Math.max(0.05, Math.min(1.4, (1.12 - ratio) * 5));
}
/** Bir günde (3 kontrol) en az bir alıcı gelme ihtimali: arayüzde dürüst etiket */
export const buyerDayChance = (s: GameState, v: Vehicle, price: number) => 1 - (1 - Math.min(1, buyerCheckChance(s, v, price))) ** 3;
export const carVisibleValue = (v: Vehicle) => (v.marketValue - v.revealed.reduce((a, d) => a + d.valueHit, 0)) * (v.washedDay ? 1.025 : 1);
/** Gerçek değer: tüm kusurlar düşülmüş (toptancı bunu bilir) */
export const carTrueValue = (v: Vehicle) => carVisibleValue(v) - v.hidden.reduce((a, d) => a + d.valueHit, 0);

export function revealAll(s: GameState, v: Vehicle) {
  if (v.hidden.length) {
    v.revealed.push(...v.hidden);
    log(s, `${v.title}: ${v.hidden.map((d) => d.label).join(', ')} çıktı!`, 'bad');
    v.hidden = [];
  }
}

/** Emanet araç satıldıysa sahibine parasını ver */
export function payConsignor(s: GameState, v: Vehicle) {
  if (!v.consign) return;
  addCash(s, -v.consign.payout, 'arac', `${v.title} emanet bedeli (${v.consign.owner})`);
  log(s, `${ek(v.consign.owner, 'e')} emanet aracının parası ödendi: ${money(v.consign.payout)}.`, 'info');
  v.consign = null;
}

export function sellCar(s: GameState, v: Vehicle, price: number, buyer: string) {
  addCash(s, price, 'arac', `${v.title} satışı (${buyer})`);
  payConsignor(s, v);
  v.status = 'satildi';
  v.soldFor = price;
  v.listPrice = null;
  v.deposit = null;
  adjTrust(s, 2);
  rememberSale(s, v, price, buyer);
  log(s, `${v.title} ${ek(buyer, 'e')} ${ek(money(price), 'e')} satıldı. Hayırlı olsun!`, 'good');
}

// ───────────── stoktaki araç aksiyonları ─────────────
function expertiseBlocked(s: GameState): string | null {
  if (s.cash < expertisePrice(s)) return 'Kasada yeterli para yok';
  if (s.minute + BAL.expertiseMinutes > 19 * 60) return "Ekspertizler 19:00'da kapanır";
  return null;
}

export function canExpertise(s: GameState, v: Vehicle): string | null {
  if (v.status !== 'stokta') return 'Araç müsait değil';
  if (v.expertiseDone) return 'Ekspertiz yapıldı';
  return expertiseBlocked(s);
}
export function doExpertise(s: GameState, v: Vehicle): number {
  addCash(s, -expertisePrice(s), 'arac', `${v.title} ekspertiz`);
  v.expertiseDone = true;
  if (v.hidden.length) revealAll(s, v);
  else log(s, `${v.title} ekspertizden temiz çıktı.`, 'good');
  return BAL.expertiseMinutes;
}

export function canRepair(s: GameState, v: Vehicle, defectId: string): string | null {
  const d = v.revealed.find((x) => x.id === defectId);
  if (!d) return 'Kusur yok';
  if (d.repairCost <= 0) return 'Tamir edilemez';
  if (v.status !== 'stokta') return 'Araç müsait değil';
  if (s.cash < repairPrice(s, d)) return 'Kasada yeterli para yok';
  return null;
}
export function doRepair(s: GameState, v: Vehicle, defectId: string) {
  const d = v.revealed.find((x) => x.id === defectId)!;
  addCash(s, -repairPrice(s, d), 'tamir', `${v.title}: ${d.label}`);
  if (s.rhythm?.parts) s.rhythm.parts = false;
  v.revealed = v.revealed.filter((x) => x.id !== defectId);
  v.status = 'tamirde';
  const days = v.pert && (d.part === 'kaporta' || d.part === 'elektrik') ? 2 : 1;
  v.repairReadyDay = s.day + days;
  log(s, `${v.title} sanayiye gitti (${d.label}). ${days > 1 ? `${days} gün sonra` : 'Yarın'} öğlen hazır.`, 'info');
}

export function canList(s: GameState, v: Vehicle, price: number): string | null {
  if (v.status === 'satildi' || v.status === 'kaporali') return 'Araç müsait değil';
  if (price < carVisibleValue(v) * 0.6) return 'Bu fiyat çok düşük';
  return null;
}
export function doList(s: GameState, v: Vehicle, price: number) {
  v.listPrice = round(price, 1000);
  log(s, `${v.title} ilana ${ek(money(v.listPrice), 'den')} kondu.`, 'info');
}

export const quickSellPrice = (v: Vehicle) => round(carTrueValue(v) * BAL.quickSellRatio, 1000);
export function canQuickSell(s: GameState, v: Vehicle): string | null {
  if (v.status !== 'stokta') return 'Araç müsait değil';
  if (v.consign) return 'Emanet araç toptancıya verilmez';
  return null;
}
export function doQuickSell(s: GameState, v: Vehicle) {
  const hadHidden = v.hidden.length > 0;
  const price = quickSellPrice(v);
  if (hadHidden) revealAll(s, v);
  sellCar(s, v, price, 'Toptancı Cevdet');
  if (hadHidden) log(s, 'Toptancı aracı görür görmez kusuru fark etti, fiyatı ona göre verdi.', 'warn');
}

// ───────────── oto pazarı ilanları ─────────────
export const offerById = (s: GameState, id: string) => s.gallery.offers.find((o) => o.id === id);

export function canOfferExpertise(s: GameState, o: CarOffer): string | null {
  if (o.vehicle.expertiseDone) return 'Ekspertiz yapıldı';
  return expertiseBlocked(s);
}
/** İlandaki aracı satın almadan ekspertize götür. Çıkan kusur pazarlıkta koz olur. */
export function doOfferExpertise(s: GameState, o: CarOffer): number {
  const v = o.vehicle;
  addCash(s, -expertisePrice(s), 'arac', `${v.title} (ilan) ekspertiz`);
  v.expertiseDone = true;
  if (v.story) log(s, v.storyLie ? `${ek(o.seller, 'in')} "${v.story.replace(/\.$/, '')}" hikâyesi yalan çıktı. Pazarlıkta koz.` : `${ek(o.seller, 'in')} anlattıkları doğru çıktı.`, v.storyLie ? 'warn' : 'info');
  const hit = v.hidden.reduce((a, d) => a + d.valueHit, 0);
  if (v.hidden.length) {
    revealAll(s, v);
    o.ask = round(o.ask - hit * 0.5, 1000);
    o.reservation = round(o.reservation - hit * 0.75, 1000);
    log(s, `Rapor elinde: ${o.seller} fiyatı ${ek(money(o.ask), 'e')} indirdi.`, 'info');
  } else log(s, `${v.title} (ilan) ekspertizden temiz çıktı.`, 'good');
  return BAL.expertiseMinutes;
}

const GALLERY_NEWS = [
  { text: 'Kur hareketlendi, sıfır araç fiyatlarına zam geldi. İkinci el kıpırdadı.', shock: 0.03 },
  { text: 'ÖTV matrah düzenlemesi söylentisi: ikinci elde fiyatlar yükselişte.', shock: 0.025 },
  { text: 'Taşıt kredisi faizleri yükseldi, ikinci elde talep düştü.', shock: -0.03 },
  { text: 'Sıfır araçta kampanya dönemi başladı, ikinci el baskı altında.', shock: -0.025 },
];

export function galleryMorning(s: GameState) {
  if (!galleryOpen(s)) { s.gallery.offers = []; return; }
  if (s.day === GALLERY_DAY && (s.season ?? 1) === 1) queueEvent(s, 'galeri_devir', {});
  if (!marketOpen(s)) { s.gallery.offers = []; return; }
  if (s.day === MARKET_DAY && (s.season ?? 1) === 1 && !s.gallery.market) queueEvent(s, 'pazar_acildi', {});
  s.gallery.offers = s.gallery.offers.filter((o) => o.expiresDay >= s.day);
  // her sabah en az 2 yeni ilan; liste 5'i geçerse en eskisi düşer
  const fresh = chance(s, 0.5) ? 3 : 2;
  const added: CarOffer[] = [];
  for (let i = 0; i < fresh; i++) { const o = generateOffer(s); added.push(o); s.gallery.offers.unshift(o); }
  maybeNadir(s, added);
  s.gallery.offers = s.gallery.offers.slice(0, 5);
  // ilk günlerde: senetle alınabilecek ucuz bir emektar garanti (öğretici görevi yapılabilir olsun)
  if (s.day <= MARKET_DAY + 1 && !s.gallery.offers.some((o) => o.acceptsSenet && o.vehicle.segment === 'Ucuz')) s.gallery.offers.unshift(generateOffer(s, { cheapSenet: true }));
  // emanet teklifi: sermayesiz kazanç kapısı
  const hasConsign = s.gallery.vehicles.some((v) => v.consign && v.status !== 'satildi');
  if (!hasConsign && stockCount(s) < s.gallery.capacity && s.day >= 2 && s.day <= 26 && chance(s, 0.2)) {
    const v = generateVehicle(s, { defectChance: 0.35, noKm: true });
    const vis = carVisibleValue(v);
    queueEvent(s, 'emanet_teklifi', { vehicle: v, owner: pick(s, CONSIGNORS), payout: round(vis * randRange(s, 0.91, 0.95), 1000) });
  }
  if (chance(s, 0.15)) {
    const n = pick(s, GALLERY_NEWS);
    s.gallery.indexShock = n.shock;
    log(s, `${n.text}`, n.shock > 0 ? 'good' : 'warn');
  }
}

// ───────────── zamanla olanlar ─────────────
export function galleryHourly(s: GameState, H: number) {
  if (!galleryOpen(s)) return;
  for (const v of s.gallery.vehicles) {
    if (v.status === 'tamirde' && v.repairReadyDay !== null && (s.day > v.repairReadyDay || (s.day === v.repairReadyDay && H >= (v.repairReadyHour ?? 12)))) {
      v.status = 'stokta';
      v.repairReadyDay = null;
      v.repairReadyHour = undefined;
      log(s, `${v.title} sanayiden geldi, pırıl pırıl.`, 'good');
      // pert araç: sökülen yerden gizli hasar çıkabilir
      if (v.pert && v.hidden.length) {
        const extra = v.hidden.reduce((a, d) => a + d.repairCost, 0);
        revealAll(s, v);
        log(s, `Usta sökünce ${v.title} için kötü haber: toparlamak ${money(extra)} daha tutacak.`, 'bad');
      }
    }
    if (v.status === 'kaporali' && H === 13 && v.deposit && v.deposit.dueDay <= s.day) {
      queueEvent(s, 'kapora_gunu', { carId: v.id });
    }
    if (v.status === 'stokta' && v.listPrice && (H === 11 || H === 14 || H === 17)) {
      // ilk satış garantisi: ilk 3 gün, makul fiyatlı ilana 14:00'te alıcı mutlaka uğrar
      const firstSale = s.day <= GALLERY_DAY + 1 && H === 14 && v.listPrice <= carVisibleValue(v) * 1.05 && !s.gallery.vehicles.some((x) => x.status === 'satildi' && x.soldFor);
      const skip = s.rhythm?.skipBuyer === s.day && !firstSale;
      if (skip && s.rhythm) s.rhythm.skipBuyer = 0;
      if (!skip && (firstSale || chance(s, buyerCheckChance(s, v, v.listPrice)))) {
        const arch = pick(s, Object.keys(ARCHETYPES) as Archetype[]);
        const a = ARCHETYPES[arch];
        let trade = null;
        if (arch === 'takasci') {
          const tv = generateVehicle(s, { defectChance: 0.55, maxBase: 760000 });
          const tvVisible = carVisibleValue(tv);
          if (tvVisible < v.listPrice * 0.75) trade = { vehicle: tv, value: round(tvVisible * randRange(s, 1.04, 1.12), 1000) };
        }
        queueEvent(s, 'arac_alicisi', {
          carId: v.id,
          buyer: pick(s, BUYERS),
          arch,
          offer: round(v.listPrice * randRange(s, a.offer[0], a.offer[1]), 1000),
          max: round(v.listPrice * randRange(s, a.max[0], a.max[1]), 1000),
          risk: Math.round(randRange(s, 0.08, 0.35) * 100) / 100,
          trade,
        });
      }
    }
  }
}

export function galleryDailyClose(s: GameState) {
  const g = s.gallery;
  for (const v of g.vehicles) {
    if (v.consign && v.status === 'stokta' && s.day >= v.consign.untilDay) {
      log(s, `${v.consign.owner} "Satamadın, arabamı geri alıyorum" dedi, ${ek(v.title, 'i')} çekip götürdü.`, 'warn');
      v.status = 'satildi';
      v.soldFor = null;
      v.consign = null;
      v.boughtFor = 0;
      (v as Vehicle & { reclaimed?: boolean }).reclaimed = true;
    }
  }
  g.vehicles = g.vehicles.filter((v) => !(v as Vehicle & { reclaimed?: boolean }).reclaimed);
  for (const v of g.vehicles) {
    if (v.status === 'satildi') continue;
    v.daysInStock++;
    addCash(s, -BAL.carHoldingCost, 'arac', `${v.title} otopark/ilan`);
  }
  // piyasa endeksi
  const r = 0.0006 + 0.006 * gauss(s) + g.indexShock;
  g.indexShock = 0;
  const f = Math.exp(r);
  g.index = Math.round(g.index * f * 10000) / 10000;
  g.indexHistory.push(g.index);
  if (g.indexHistory.length > 30) g.indexHistory.shift();
  const age = 0.999; // her gün biraz eskir
  for (const v of g.vehicles) if (v.status !== 'satildi') v.marketValue = round(v.marketValue * f * age, 1000);
  for (const o of g.offers) {
    o.vehicle.marketValue = round(o.vehicle.marketValue * f * age, 1000);
    o.ask = round(o.ask * f, 1000);
    o.reservation = round(o.reservation * f, 1000);
  }
}
