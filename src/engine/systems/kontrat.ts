/**
 * Kurumsal anlaşmalar (sipariş panosu): firmalar ara sıra teklif bırakır.
 * - Akşam saati kontratı: 4 hafta boyunca haftada bir akşam saati sabit kiralanır. Gelir garanti,
 *   ama o saat başka takıma verilemez; bozarsan ceza ve güven kaybı.
 * - Filo siparişi: belirli segmentte araç, son güne kadar teslim. Firma ekspertizle alır, üstüne prim öder.
 */
import { WEEKDAYS } from '../constants';
import { money, round } from '../format';
import { addCash, adjTrust, log, uid, weekday } from '../helpers';
import { chance, pick, randInt, randRange } from '../rng';
import type { Contract, GameState, Vehicle } from '../types';
import { carTrueValue, carVisibleValue, galleryOpen, revealAll, sellCar } from './gallery';
import { bookSlot, slotAt } from './pitch';

export const SAAT_WEEKS = 4;
export const CANCEL_MUL = 2;
export const FILO_DAYS = 7;
export const FILO_MARKUP = 1.05;
const MAX_LIVE = 2;

const SAAT_FIRMS = ['Yıldız Lojistik', 'Kuzey Yazılım', 'Doğa Sigorta', 'Marmara Kargo', 'Ege Tekstil', 'Belediye Personeli', 'Hastane Doktorları', 'Banka Şubesi'];
const FILO: { segment: string; firms: string[] }[] = [
  { segment: 'Ticari', firms: ['Hızlı Kargo', 'Mahalle Market Zinciri', 'Tesisatçı Kardeşler'] },
  { segment: 'Ekonomik', firms: ['Kent Rent a Car', 'Sürücü Kursu', 'Emlak Ofisi'] },
  { segment: 'Orta', firms: ['Personel Servisi', 'İlaç Mümessilleri', 'Sigorta Acentesi'] },
];

export const contracts = (s: GameState) => s.contracts ?? [];
export const offers = (s: GameState) => contracts(s).filter((c) => c.status === 'teklif');
export const active = (s: GameState) => contracts(s).filter((c) => c.status === 'aktif');
export const contractById = (s: GameState, id: string) => contracts(s).find((c) => c.id === id);
export const wdName = (wd: number) => WEEKDAYS[wd];

/** Bu saat başka bir şeye bağlı mı? (sabit takım ya da başka kontrat) */
function hourBusy(s: GameState, wd: number, hour: number, except?: string) {
  if (s.pitch.teams.some((t) => t.active && t.regular && t.weekday === wd && t.hour === hour)) return 'O saatte sabit takımın var';
  if (active(s).some((c) => c.id !== except && c.kind === 'saat' && c.wd === wd && c.hour === hour)) return 'O saat başka firmaya bağlı';
  return null;
}

/** Sabah: süresi geçen teklifler düşer, filo süresi biten sipariş kapanır, ara sıra yeni teklif gelir */
export function kontratMorning(s: GameState) {
  if (!s.contracts) s.contracts = [];
  for (const c of [...s.contracts]) {
    if (c.status === 'teklif' && c.offerUntil < s.day) {
      s.contracts = s.contracts.filter((x) => x !== c);
      continue;
    }
    if (c.status === 'aktif' && c.kind === 'filo' && (c.untilDay ?? 0) < s.day) {
      s.contracts = s.contracts.filter((x) => x !== c);
      const got = c.got ?? 0;
      adjTrust(s, got > 0 ? -1 : -3);
      log(s, `${c.firm} siparişinin süresi doldu: ${got}/${c.need} araç teslim edildi. Firma "bir daha düşünürüz" dedi.`, 'bad');
    }
  }
  if (s.day < 5 || s.contracts.length >= MAX_LIVE || offers(s).length) return;
  if (!chance(s, 0.22)) return;
  const filo = galleryOpen(s) && chance(s, 0.45);
  if (filo) {
    const f = pick(s, FILO);
    const need = chance(s, 0.6) ? 1 : 2;
    s.contracts.push({
      id: uid(s, 'kt'), kind: 'filo', firm: pick(s, f.firms), status: 'teklif', offerUntil: s.day + 1,
      segment: f.segment, need, got: 0, untilDay: s.day + FILO_DAYS, bonus: round(need * randRange(s, 12000, 20000), 500),
    });
  } else {
    let wd = randInt(s, 0, 4);
    let hour = pick(s, [20, 21, 22]);
    for (let i = 0; i < 6 && hourBusy(s, wd, hour); i++) { wd = randInt(s, 0, 4); hour = pick(s, [20, 21, 22]); }
    if (hourBusy(s, wd, hour)) return;
    s.contracts.push({
      id: uid(s, 'kt'), kind: 'saat', firm: pick(s, SAAT_FIRMS), status: 'teklif', offerUntil: s.day + 1,
      wd, hour, price: round(s.pitch.basePrice * randRange(s, 0.9, 1.0), 100), weeksLeft: SAAT_WEEKS,
    });
  }
  log(s, 'Sipariş panosuna yeni bir kurumsal teklif düştü.', 'info');
}

export function canAccept(s: GameState, c: Contract): string | null {
  if (c.status !== 'teklif') return 'Teklif değil';
  if (c.kind === 'saat') return hourBusy(s, c.wd!, c.hour!, c.id);
  return null;
}
export function accept(s: GameState, c: Contract) {
  c.status = 'aktif';
  if (c.kind === 'saat') {
    log(s, `${c.firm} ile anlaştın: ${SAAT_WEEKS} hafta her ${wdName(c.wd!)} ${c.hour}:00, maç başı ${money(c.price!)}.`, 'good');
    // bugün o gün ve saat hâlâ boşsa hemen yazılır
    if (weekday(s.day) === c.wd && c.hour! * 60 > s.minute + 60 && slotAt(s, c.hour!)?.status === 'bos') {
      bookSlot(s, c.hour!, { name: c.firm, captain: 'İK', reliability: 0.99, price: c.price! });
      c.weeksLeft = (c.weeksLeft ?? 1) - 1;
    }
  } else {
    log(s, `${c.firm} siparişi alındı: ${c.need} adet ${c.segment} araç, ${c.untilDay}. güne kadar.`, 'good');
  }
}
export function decline(s: GameState, c: Contract) {
  s.contracts = contracts(s).filter((x) => x !== c);
}

export const cancelPenalty = (c: Contract) => (c.kind === 'saat' ? (c.price ?? 0) * CANCEL_MUL : 0);
export function cancel(s: GameState, c: Contract) {
  const pen = cancelPenalty(c);
  if (pen) addCash(s, -pen, 'ceza', `${c.firm} kontratını bozma cezası`);
  adjTrust(s, -3);
  s.contracts = contracts(s).filter((x) => x !== c);
  log(s, `${c.firm} anlaşmasını bozdun${pen ? `, ${money(pen)} ceza ödedin` : ''}. Çarşıda "sözünde durmuyor" dediler.`, 'bad');
}

/** Kontrat saatini yaz; o saat (sabit takım, lig) doluysa en yakın boş akşam saatine kaydır */
function bookContract(s: GameState, c: Contract): number | null {
  const order = [c.hour!, ...[20, 21, 22, 19, 23].filter((h) => h !== c.hour)];
  for (const h of order) {
    const slot = slotAt(s, h);
    if (!slot || slot.status !== 'bos') continue;
    bookSlot(s, h, { name: c.firm, captain: 'İK', reliability: 0.99, price: c.price! });
    return h;
  }
  return null;
}

/** Gün başında, sabit takımlardan sonra: kontratlı saatleri yaz */
export function kontratSlots(s: GameState) {
  const wd = weekday(s.day);
  for (const c of active(s)) {
    if (c.kind !== 'saat' || c.wd !== wd) continue;
    const h = bookContract(s, c);
    if (h === null) {
      log(s, `${c.firm} bu hafta yer bulamadı; maç gelecek haftaya kaldı.`, 'warn');
      continue;
    }
    if (h !== c.hour) log(s, `${c.firm} bu hafta ${h}:00'e kaydırıldı (${c.hour}:00 doluydu).`, 'info');
    c.weeksLeft = (c.weeksLeft ?? 1) - 1;
    if (c.weeksLeft <= 0) {
      s.contracts = contracts(s).filter((x) => x !== c);
      adjTrust(s, 2);
      log(s, `${c.firm} ile anlaşma bu akşamki maçla tamamlanıyor. "Memnun kaldık" dediler.`, 'good');
    }
  }
}

/** Filo siparişine uyan araçlar: stokta, emanet değil, segment tutuyor */
export function fits(s: GameState, c: Contract, v: Vehicle) {
  return c.kind === 'filo' && c.status === 'aktif' && v.status === 'stokta' && !v.consign && v.segment === c.segment;
}
export const deliverPrice = (v: Vehicle) => round(carTrueValue(v) * FILO_MARKUP, 500);
/** Oyuncunun gördüğü tahmin: gizli kusur çıkarsa firma düşer */
export const deliverEstimate = (v: Vehicle) => round(carVisibleValue(v) * FILO_MARKUP, 500);

export function canDeliver(s: GameState, c: Contract, v: Vehicle): string | null {
  if (!fits(s, c, v)) return 'Bu araç siparişe uymuyor';
  if (v.revealed.length) return 'Bilinen kusurları tamir ettir; firma kusurlu araç almaz';
  return null;
}
export function deliver(s: GameState, c: Contract, v: Vehicle) {
  const hidden = v.hidden.length > 0;
  if (hidden) revealAll(s, v);
  const price = deliverPrice(v);
  sellCar(s, v, price, c.firm);
  if (hidden) { adjTrust(s, -2); log(s, `${c.firm} ekspertizinde gizli kusur çıktı; fiyattan düştüler, güven sarsıldı.`, 'warn'); }
  c.got = (c.got ?? 0) + 1;
  if (c.got >= (c.need ?? 1)) {
    addCash(s, c.bonus ?? 0, 'arac', `${c.firm} sipariş primi`);
    adjTrust(s, 3);
    s.contracts = contracts(s).filter((x) => x !== c);
    log(s, `${c.firm} siparişi tamam! ${money(c.bonus ?? 0)} prim kasada.`, 'good');
  }
}

/** Galeride bu araca uyan aktif filo siparişi */
export const orderFor = (s: GameState, v: Vehicle) => active(s).find((c) => fits(s, c, v));
