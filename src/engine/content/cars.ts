import { round } from '../format';
import { clamp, uid } from '../helpers';
import { chance, pick, rand, randInt, randRange, weightedPick } from '../rng';
import type { CarOffer, Defect, GameState, SellerType, Vehicle } from '../types';

// Marka/model yok: segment tarifleri. base = 2020 model, 100.000 km, temiz.
export const CAR_TEMPLATES = [
  { title: 'Küçük Şehir Arabası', segment: 'Ekonomik', base: 560000, years: [2010, 2020], fuels: ['Benzin · Manuel', 'Benzin · Otomatik'] },
  { title: 'Kompakt Hatchback', segment: 'Ekonomik', base: 720000, years: [2012, 2021], fuels: ['Benzin · Manuel', 'Dizel · Manuel', 'Benzin · Otomatik'] },
  { title: 'Dizel Sedan', segment: 'Orta', base: 820000, years: [2011, 2021], fuels: ['Dizel · Manuel', 'Dizel · Otomatik'] },
  { title: 'Hafif Ticari Kombi', segment: 'Ticari', base: 760000, years: [2011, 2021], fuels: ['Dizel · Manuel'] },
  { title: 'Eski Kasa Sedan', segment: 'Ekonomik', base: 640000, years: [2006, 2012], fuels: ['Benzin+LPG · Manuel', 'Dizel · Manuel'] },
  { title: 'Emektar Hatchback', segment: 'Ucuz', base: 470000, years: [2004, 2011], fuels: ['Benzin+LPG · Manuel', 'Benzin · Manuel'] },
  { title: 'Kompakt SUV', segment: 'Üst', base: 1250000, years: [2015, 2022], fuels: ['Dizel · Otomatik', 'Benzin · Otomatik', 'Hibrit · Otomatik'] },
] as const;

const COLORS = ['Beyaz', 'Siyah', 'Gümüş gri', 'Füme', 'Lacivert', 'Kırmızı', 'Bej', 'Mavi'];
const PANELS = ['sağ ön kapı', 'sol arka çamurluk', 'kaput', 'bagaj kapağı', 'sol ön çamurluk', 'tavan'];

export function carValue(base: number, year: number, km: number, index: number) {
  const age = 0.92 ** (2020 - year);
  const kmF = clamp(1 - (km - 100000) / 900000, 0.62, 1.1);
  return round(base * age * kmF * index, 1000);
}

type DefectGen = { w: number; visible: number; make: (s: GameState, value: number) => Omit<Defect, 'id'> };
const DEFECTS: DefectGen[] = [
  { w: 4, visible: 0.5, make: (s) => ({ part: 'boya', label: `Lokal boya (${pick(s, PANELS)})`, repairCost: round(randRange(s, 6500, 10000), 500), valueHit: round(randRange(s, 9000, 14000), 1000) }) },
  { w: 3, visible: 0.35, make: (s, v) => ({ part: 'kaporta', label: `Değişen parça (${pick(s, PANELS)})`, repairCost: 0, valueHit: round(v * randRange(s, 0.03, 0.05), 1000) }) },
  { w: 2, visible: 0.15, make: (s, v) => ({ part: 'tramer', label: `Tramer kaydı (${round(randRange(s, 40000, 140000), 5000).toLocaleString('tr-TR')} ₺)`, repairCost: 0, valueHit: round(v * randRange(s, 0.05, 0.08), 1000) }) },
  { w: 2, visible: 0.08, make: (s, v) => ({ part: 'motor', label: 'Motor yağ eksiltiyor', repairCost: round(randRange(s, 28000, 45000), 1000), valueHit: round(v * randRange(s, 0.09, 0.12), 1000) }) },
  { w: 2, visible: 0.08, make: (s, v) => ({ part: 'sanziman', label: 'Şanzıman vuruntusu', repairCost: round(randRange(s, 34000, 50000), 1000), valueHit: round(v * randRange(s, 0.1, 0.14), 1000) }) },
  { w: 2, visible: 0.25, make: (s) => ({ part: 'elektrik', label: 'Klima / cam elektriği arızalı', repairCost: round(randRange(s, 5000, 9000), 500), valueHit: round(randRange(s, 8000, 12000), 1000) }) },
  { w: 2, visible: 0.2, make: (s) => ({ part: 'suspansiyon', label: 'Ön takım sesi', repairCost: round(randRange(s, 7000, 12000), 500), valueHit: round(randRange(s, 10000, 15000), 1000) }) },
  { w: 0.7, visible: 0, make: (s, v) => ({ part: 'km', label: 'Kilometre düşürülmüş', repairCost: 0, valueHit: round(v * 0.12, 1000) }) },
];

export function generateVehicle(s: GameState, opts: { defectChance: number; maxBase?: number; noKm?: boolean }): Vehicle {
  const pool = CAR_TEMPLATES.filter((t) => !opts.maxBase || t.base <= opts.maxBase);
  // ucuz emektarlar pazarda daha sık: sermayesi az esnafın ekmeği
  const tpl = weightedPick(s, [...pool], (t) => (t.segment === 'Ucuz' ? 2.2 : 1))!;
  const year = randInt(s, tpl.years[0], tpl.years[1]);
  const km = round((2026 - year) * randRange(s, 9000, 19000), 1000);
  const value = carValue(tpl.base, year, km, s.gallery.index);
  const v: Vehicle = {
    id: uid(s, 'c'),
    title: `${year} ${tpl.title}`,
    segment: tpl.segment,
    year,
    km,
    fuel: pick(s, tpl.fuels),
    color: pick(s, COLORS),
    marketValue: value,
    boughtFor: 0,
    hidden: [],
    revealed: [],
    expertiseDone: false,
    listPrice: null,
    daysInStock: 0,
    status: 'stokta',
    repairReadyDay: null,
    deposit: null,
    soldFor: null,
  };
  if (chance(s, opts.defectChance)) {
    const n = chance(s, 0.3) ? 2 : 1;
    const used = new Set<string>();
    for (let i = 0; i < n; i++) {
      const g = weightedPick(s, DEFECTS.filter((d, i) => !(opts.noKm && i === 7)), (d) => d.w)!;
      const d = { id: uid(s, 'd'), ...g.make(s, value) };
      if (used.has(d.part)) continue;
      used.add(d.part);
      (chance(s, g.visible) ? v.revealed : v.hidden).push(d);
    }
  }
  // araç geçmişi: gizli kusurlu araçların bir kısmı "tertemiz" hikâyesiyle gelir (yalan)
  if (v.hidden.length) {
    if (chance(s, 0.55)) { v.story = pick(s, STORY_CLEAN); v.storyLie = true; }
    else v.story = pick(s, STORY_HONEST);
  } else v.story = pick(s, chance(s, 0.6) ? STORY_CLEAN : STORY_NEUTRAL);
  return v;
}

/** Satıcının anlattığı geçmiş: ekspertiz doğruluğunu ortaya çıkarır */
const STORY_CLEAN = [
  'Emekli öğretmenin, hep garajda yattı.',
  'Doktor kullandı, sadece hastaneye gidip geldi.',
  'Bayan kullanımı, bakımları yetkili serviste.',
  'Hafta sonu arabası, uzun yol görmedi.',
  'Tek sahibinden, faturası elimde.',
  'Yurt dışındaki oğlunun, yılda bir ay kullanıldı.',
];
const STORY_HONEST = [
  'Taksi çıkması, motor biraz yorgun.',
  'Şirket filosundan çıktı, çok yol yaptı.',
  'Çiftlikte kullanıldı, alt takımı gördü geçirdi.',
  'Bir ara hasar aldı ama düzgün yapıldı dendi.',
];
const STORY_NEUTRAL = ['Aile arabası, çocuklar okula bununla gitti.', 'Memur arabası, işe gidip geldi.', 'Esnaf aracı, mal taşıdı biraz.'];

/** Satıcı isimleri türe göre: aynı isim iki farklı ilanda görünmesin */
const SELLERS: Record<SellerType, string[]> = {
  sahibinden: ['Gülay Hanım', 'Ramazan', 'Sevgi Hanım', 'Kemal Usta', 'Necmi Amca', 'Aslı Hanım', 'Fikret', 'Hülya Hanım', 'Oğuz Bey', 'Tuncay', 'Nurten Teyze', 'Barış'],
  galerici: ['Oto Yıldız (galeri)', 'Ozan Oto (galeri)', 'Doğan Oto (galeri)', 'Kartal Motors (galeri)', 'Güven Otomotiv (galeri)', 'Ekin Oto (galeri)'],
  acil: ['Mahmut Bey', 'Bayram', 'Sinan', 'Erdal Abi', 'Murat', 'Zafer', 'Cengiz', 'Levent'],
};
const BLURBS: Record<SellerType, string[]> = {
  sahibinden: ['"Tek elden, bakımları servisten."', '"Eşimin arabası, az kullanıldı."', '"Yurt dışına gidiyorum, satılık."', '"Hanımın kullandığı araç, garaj arabası."'],
  galerici: ['"Takas olur, senet olur."', '"Sanayide bakımı yeni yapıldı."', '"Kendi ekspertizimiz var, temiz."', '"Esnafa esnaf fiyatı."'],
  acil: ['"Acil nakit lazım, pazarlık var."', '"Borcum var, bugün satarım."', '"İcra kapıda abi, ucuza veriyorum."', '"Ameliyat parası lazım, gelen alsın."'],
};
export const SELLER_LABEL: Record<SellerType, string> = { sahibinden: 'Sahibinden', galerici: 'Galeriden', acil: 'Acil satılık' };

export function generateOffer(s: GameState, opts: { cheapSenet?: boolean } = {}): CarOffer {
  const type: SellerType = opts.cheapSenet ? 'sahibinden' : weightedPick(s, ['sahibinden', 'galerici', 'acil'] as SellerType[], (t) => ({ sahibinden: 0.45, galerici: 0.35, acil: 0.2 })[t])!;
  const cfg = {
    sahibinden: { defect: 0.4, ask: [1.03, 1.1], res: [0.85, 0.92], patience: 4, senet: 0.35 },
    galerici: { defect: 0.5, ask: [1.06, 1.12], res: [0.93, 0.98], patience: 3, senet: 1 },
    acil: { defect: 0.55, ask: [0.9, 0.98], res: [0.76, 0.85], patience: 5, senet: 0 },
  }[type];
  const v = generateVehicle(s, { defectChance: cfg.defect, noKm: type === 'galerici', maxBase: opts.cheapSenet ? 470000 : undefined });
  const visible = v.marketValue - v.revealed.reduce((a, d) => a + d.valueHit, 0);
  const taken = new Set(s.gallery.offers.map((o) => o.seller));
  const pool = SELLERS[type].filter((n) => !taken.has(n));
  const seller = pick(s, pool.length ? pool : SELLERS[type]);
  return {
    id: uid(s, 'o'),
    vehicle: v,
    seller,
    sellerType: type,
    ask: round(visible * randRange(s, cfg.ask[0], cfg.ask[1]), 1000),
    reservation: round(visible * randRange(s, cfg.res[0], cfg.res[1]), 1000),
    patience: cfg.patience,
    expiresDay: s.day + (rand(s) < 0.5 ? 0 : 1),
    acceptsSenet: opts.cheapSenet || rand(s) < cfg.senet,
    blurb: pick(s, BLURBS[type]),
  };
}
