import { patienceMod, rememberSale } from './life';
import { money, round } from '../format';
import { addCash, adjTrust, log, queueEvent } from '../helpers';
import { chance, pick } from '../rng';
import type { CarOffer, GameState, Negotiation, NegWhy, PayMode, Vehicle } from '../types';
import { SELLER_LABEL } from '../content/cars';
import { addNote } from './finance';
import { ARCHETYPES, carById, carVisibleValue, payConsignor, stockCount, type Archetype } from './gallery';
import { peek } from './staff';
import { ek } from '../tr';

/** Ödeme şekline göre fiyat farkı. Fiyatlar nakit bazında tutulur, ekranda bu çarpanla gösterilir. */
export const MODE_FACTOR: Record<PayMode, number> = { nakit: 1, kapora: 1, senet: 1.07, takas: 1.03 };
export const MODE_LABEL: Record<PayMode, string> = { nakit: 'Nakit', kapora: 'Kaporalı', senet: 'Senetli', takas: 'Takaslı' };
export const SENET_DOWN_BUY = 0.3; // alışta peşinat
export const SENET_DOWN_SELL = 0.4; // satışta alınan peşinat
export const KAPORA = 10000;

export const shownPrice = (n: Negotiation, base: number) => round(base * MODE_FACTOR[n.mode], 1000);
export const theirPrice = (n: Negotiation) => shownPrice(n, n.current);

const say = (n: Negotiation, text: string, from: 'npc' | 'me' | 'sys' = 'npc') => n.messages.push({ from, text });

// ───────────── başlatma ─────────────
export function canStartBuy(s: GameState, offerId: string): string | null {
  const o = s.gallery.offers.find((x) => x.id === offerId);
  if (!o) return 'İlan kalkmış';
  if (stockCount(s) >= s.gallery.capacity) return `Galeri dolu (${s.gallery.capacity} araç)`;
  if (s.minute >= 21 * 60) return 'Bu saatte kimse araç göstermez';
  return affordBlock(s, o);
}

/** Satıcının inebileceği en düşük fiyata bile kasa yetmiyorsa masaya oturmanın anlamı yok */
export function affordBlock(s: GameState, o: CarOffer): string | null {
  if (s.cash >= o.reservation) return null;
  const senetOk = o.acceptsSenet && s.trust >= 30;
  if (!senetOk) return o.acceptsSenet ? 'Kasan yetmiyor · senet için güven 30 lazım' : 'Kasan yetmiyor · senet kabul etmiyor';
  if (s.cash < o.reservation * MODE_FACTOR.senet * SENET_DOWN_BUY) return 'Senet peşinatına bile kasa yetmiyor';
  return null;
}
/** Nakde yetmiyor ama senetle alınabilir */
export const senetOnly = (s: GameState, o: CarOffer) => s.cash < o.reservation && !affordBlock(s, o);

export function startBuy(s: GameState, offerId: string) {
  const o = s.gallery.offers.find((x) => x.id === offerId)!;
  const modes: PayMode[] = ['nakit'];
  if (o.acceptsSenet && s.trust >= 30) modes.push('senet');
  const greet: Record<string, string[]> = {
    sahibinden: ['"Hoş geldin. Araba ortada, bakarsın."', '"Buyur, çay içer misin? Arabam temizdir."'],
    galerici: ['"Hoş geldin meslektaş. Esnaf fiyatı yaparız."', '"Gel bakalım, bu araç kapış kapış gider."'],
    acil: ['"Abi açık konuşayım, nakit lazım. Ciddiysen anlaşırız."', '"Bugün satmam lazım. Ne düşünüyorsun?"'],
  };
  s.negotiation = {
    side: 'alis',
    refId: o.id,
    title: o.vehicle.title,
    npc: o.seller,
    arch: o.sellerType,
    archLabel: SELLER_LABEL[o.sellerType],
    // ekspertiz satıcının hikâyesini yalanladıysa pazarlıkta koz: taban %6 iner
    reservation: o.vehicle.expertiseDone && o.vehicle.storyLie ? Math.round((o.reservation * 0.94) / 1000) * 1000 : o.reservation,
    current: o.ask,
    lastMine: null,
    patience: Math.max(1, o.patience + patienceMod(s)),
    maxPatience: Math.max(1, o.patience + patienceMod(s)),
    mood: o.sellerType === 'galerici' ? 2 : 3,
    concession: o.sellerType === 'acil' ? 0.45 : o.sellerType === 'galerici' ? 0.3 : 0.35,
    askedLast: false,
    final: false,
    mode: 'nakit',
    modes,
    trade: null,
    buyerRisk: 0,
    messages: [],
    result: null,
    dealPrice: null,
  };
  say(s.negotiation, `${pick(s, greet[o.sellerType])} İstediği: ${money(o.ask)}.`);
  if (o.vehicle.expertiseDone && o.vehicle.storyLie) say(s.negotiation, `"${o.vehicle.story?.replace(/\.$/, '')}" demiştin; ekspertiz başka söylüyor.`, 'me');
  if (o.acceptsSenet && s.trust < 30) say(s.negotiation, 'Güvenin düşük olduğu için senetle satmıyor.', 'sys');
}

export interface SellCtx {
  carId: string;
  buyer: string;
  arch: Archetype;
  offer: number;
  max: number;
  risk: number;
  trade: { vehicle: Vehicle; value: number } | null;
}

export function startSell(s: GameState, c: SellCtx) {
  const v = carById(s, c.carId)!;
  const a = ARCHETYPES[c.arch];
  const cut = defectCut(v, c.arch, c.max);
  const modes: PayMode[] = ['nakit', 'kapora', 'senet'];
  if (c.trade) modes.push('takas');
  s.negotiation = {
    side: 'satis',
    refId: c.carId,
    title: v.title,
    npc: c.buyer,
    arch: c.arch,
    archLabel: a.label,
    reservation: c.max - cut.amount,
    current: Math.min(c.offer, c.max - cut.amount),
    lastMine: null,
    patience: Math.max(1, a.patience + patienceMod(s)),
    maxPatience: Math.max(1, a.patience + patienceMod(s)),
    mood: a.mood,
    concession: a.concession,
    askedLast: false,
    final: false,
    mode: c.trade ? 'takas' : 'nakit',
    modes,
    trade: c.trade,
    buyerRisk: c.risk,
    messages: [],
    result: null,
    dealPrice: null,
    defectCut: cut.amount || undefined,
    defectLabel: cut.label,
  };
  const n = s.negotiation;
  say(n, `"İlan ${money(v.listPrice ?? v.marketValue)} ama ben ${money(c.offer)} veririm."`);
  if (c.trade) say(n, `"Benim ${c.trade.vehicle.title} var, onu ${ek(money(c.trade.value), 'e')} sayarsan farkı nakit veririm."`);
}

export const DEFECT_TOLERANCE = 1.05;
/**
 * Alıcı, tamir edilmemiş bilinen kusuru görür: ilan fiyatı kusuru karşılamıyorsa
 * (ilan, görünen değerin %5'inden fazla üstündeyse) tavanından düşer. Şüpheci alıcı daha çok düşer.
 */
export function defectCut(v: Vehicle, arch: Archetype, max: number): { amount: number; label?: string } {
  if (!v.revealed.length || !v.listPrice) return { amount: 0 };
  // makul pay (%5) içinde fiyatlanan araçta alıcı kusuru ayrıca kesmez
  const over = v.listPrice - carVisibleValue(v) * DEFECT_TOLERANCE;
  if (over <= 0) return { amount: 0 };
  const hit = v.revealed.reduce((a, d) => a + d.valueHit, 0);
  const k = arch === 'supheci' ? 0.45 : 0.3;
  const amount = round(Math.min(hit * k, over, max * (arch === 'supheci' ? 0.09 : 0.06)), 1000);
  const worst = v.revealed.slice().sort((a, b) => b.valueHit - a.valueHit)[0];
  return amount > 0 ? { amount, label: worst.label } : { amount: 0 };
}

export const WHY_LABEL: Record<NegWhy, string> = {
  butce: 'Bütçesi yetmiyor',
  kusur: 'Kusuru gördü',
  acele_yok: 'Acelesi yok',
  zarar: 'Zararına satmaz',
  kirildi: 'Kırıldı',
  sabir: 'Sabrı tükendi',
  son_soz: 'Son sözünü söylemişti',
};

/** Karşı tarafın kabul edeceği sınır: alışta en düşük, satışta en yüksek (nakit bazında) */
export function acceptLine(n: Negotiation) {
  return n.side === 'alis' ? n.reservation + (n.current - n.reservation) * greed(n) : n.reservation - (n.reservation - n.current) * greed(n);
}

/**
 * Teklif neden reddedildi: yalnız pazarlığın gerçek sayılarından çıkar, zar atmaz.
 * Aynı durumda aynı teklif hep aynı gerekçeyi alır.
 */
export function rejectWhy(n: Negotiation, O: number): { why: NegWhy; text: string } {
  const near = (a: number, b: number) => Math.abs(a - b) / Math.max(1, b) < 0.03;
  if (n.side === 'alis') {
    if (O < n.reservation) {
      const t = n.arch === 'acil' ? 'Nakde sıkışık ama bu rakam onu zarara sokar.' : n.arch === 'galerici' ? 'Esnaf payını bile kurtarmıyor; altına inmez.' : 'Arabaya verdiği emeği bu rakamda bulamıyor.';
      return { why: 'zarar', text: `${t}${near(O, n.reservation) ? ' Az kaldı.' : ''}` };
    }
    return { why: 'acele_yok', text: `Sabrı var (${n.patience}/${n.maxPatience} tur kaldı), daha fazlasını bekliyor. Birkaç tur sonra bu rakama razı olabilir.` };
  }
  if (O > n.reservation) {
    if (n.defectCut && O <= n.reservation + n.defectCut)
      return { why: 'kusur', text: `"${n.defectLabel}" gözüne takıldı; kusur olmasa bu rakamı verirdi. Tamir ettirmek ya da ilanı düşürmek işe yarar.` };
    return { why: 'butce', text: `Cebindeki para bu rakama yetmiyor.${near(O, n.reservation) ? ' Az kaldı.' : ''}` };
  }
  return { why: 'acele_yok', text: `Acelesi yok (${n.patience}/${n.maxPatience} tur kaldı), biraz daha bekleyip pazarlık eder. Birkaç tur sonra bu rakama razı olabilir.` };
}

const sayWhy = (n: Negotiation, r: { why: NegWhy; text: string }) => n.messages.push({ from: 'sys', text: `${WHY_LABEL[r.why]}: ${r.text}`, why: r.why });

// ───────────── pazarlık adımları ─────────────
function greed(n: Negotiation) {
  // ilk turlarda karşı taraf tabandan biraz daha fazlasını ister
  return n.final ? 0 : 0.5 * (n.patience / n.maxPatience);
}

export function offerBounds(n: Negotiation) {
  // ekranda girilebilecek teklif aralığı (gösterilen fiyatlarla)
  const cur = theirPrice(n);
  return n.side === 'alis' ? { min: round(cur * 0.6, 1000), max: cur } : { min: cur, max: round(cur * 1.4, 1000) };
}

export function canOffer(s: GameState, amountShown: number): string | null {
  const n = s.negotiation;
  if (!n || n.result) return 'Pazarlık bitti';
  if (n.side === 'alis') {
    const need = n.mode === 'senet' ? amountShown * SENET_DOWN_BUY : amountShown;
    if (s.cash < need) return n.mode === 'senet' ? 'Peşinat için kasa yetmiyor' : 'Kasada bu kadar nakit yok';
  }
  if (n.side === 'satis' && n.mode === 'takas' && n.trade && amountShown < n.trade.value * MODE_FACTOR.takas) return 'Takas değerinin altında olmaz';
  return null;
}

export function makeOffer(s: GameState, amountShown: number) {
  const n = s.negotiation!;
  const O = amountShown / MODE_FACTOR[n.mode];
  n.lastMine = O;
  say(n, n.side === 'alis' ? `${money(amountShown)} veririm.` : `${ek(money(amountShown), 'den')} aşağı olmaz.`, 'me');

  if (n.side === 'alis') {
    if (O >= n.current) return deal(s, n.current);
    if (O >= acceptLine(n)) {
      say(n, pick(s, ['"Hadi hayırlı olsun, el sıkışalım."', '"Tamam, sana kıyamadım."', '"Peki, senin olsun."']));
      return deal(s, O);
    }
  } else {
    if (O <= n.current) return deal(s, n.current);
    if (O <= acceptLine(n)) {
      say(n, pick(s, ['"Tamam, anlaştık. Hayırlı olsun."', '"Peki, uzatmayalım."', '"Olsun, bu araç bana lazım."']));
      return deal(s, O);
    }
  }

  // karşı teklif: gerekçe bu turdan sonra kalan sabırla söylenir
  n.patience -= 1;
  const r = rejectWhy(n, O);
  const gap = Math.abs(n.current - O) / n.current;
  if (gap > 0.12) {
    n.mood -= gap > 0.2 ? 2 : 1;
    say(n, pick(s, n.side === 'alis' ? ['"Abi dalga mı geçiyorsun?"', '"Bu paraya bisiklet alırsın."', '"Ayıp oluyor ama abi."'] : ['"O paraya sıfırını alırım abi."', '"Kardeşim insaf."', '"Hayal kuruyorsun."']));
  }
  if (n.final || n.mood <= 0 || n.patience <= 0) {
    say(n, pick(s, ['"Ben kalkayım, sen düşün."', '"Bu iş olmayacak, kolay gelsin."', '"Anlaşamadık, hayırlı işler."']));
    sayWhy(n, n.final ? { why: 'son_soz', text: `Son rakamını söylemişti, altına/üstüne çıkmadın. ${r.text}` } : n.mood <= 0 ? { why: 'kirildi', text: 'Teklifler ona çok uzak geldi, keyfi kaçtı.' } : { why: 'sabir', text: `${n.maxPatience} tur pazarlık etti, daha uzatmaz.` });
    return leave(s, true);
  }
  sayWhy(n, gap > 0.12 ? { ...r, text: `${r.text} Ama teklif çok uzak geldi, keyfi kaçtı.` } : r);
  const target = n.side === 'alis' ? Math.max(n.reservation, O) : Math.min(n.reservation, O);
  let next = round(n.current + (target - n.current) * n.concession, 1000);
  if (next === n.current) next = n.current + (n.side === 'alis' ? -1000 : 1000);
  n.current = n.side === 'alis' ? Math.max(n.reservation, next) : Math.min(n.reservation, next);
  if (n.patience === 1) {
    n.final = true;
    say(n, `"Son sözüm ${money(theirPrice(n))}. Olmazsa olmaz."`);
  } else {
    say(n, pick(s, n.side === 'alis' ? ['"Senin için {p} olsun."', '"{p}, daha aşağısı zarar."', '"Hadi {p}, çayını da içersin."'] : ['"{p} veririm, o kadar."', '"Biraz daha çıkayım: {p}."', '"{p}, eşim duymasın."']).replace('{p}', money(theirPrice(n))));
  }
}

export function askLastPrice(s: GameState) {
  const n = s.negotiation!;
  if (n.askedLast || n.result || n.lastMine === null) return;
  n.askedLast = true;
  say(n, '"Son oluru ne?"', 'me');
  n.patience -= 1;
  n.mood -= 1;
  // keyfi kaçmış karşı taraf "pazarlıkla mı uğraşıyorsun" deyip kalkar (zar yok: aynı durumda hep aynı)
  if (n.mood <= 0) {
    say(n, '"Ne pazarlığıyla uğraşıyorsun be kardeşim? Kalk, işim var."');
    sayWhy(n, { why: 'kirildi', text: 'Keyfi zaten kaçmıştı; "son oluru" sorusu bardağı taşırdı.' });
    leave(s, true);
    return;
  }
  const r = n.reservation;
  n.current = n.side === 'alis' ? Math.max(r, round(r + (n.current - r) * 0.5, 1000)) : Math.min(r, round(r - (r - n.current) * 0.5, 1000));
  n.final = true;
  say(n, n.side === 'alis' ? `"Kuruşu kuruşuna ${money(theirPrice(n))}. Bunun altı yok."` : `"Çıkabileceğim son rakam ${money(theirPrice(n))}."`);
}

export function canAcceptTheirs(s: GameState): string | null {
  const n = s.negotiation;
  if (!n || n.result) return 'Pazarlık bitti';
  if (n.side === 'alis') return canOffer(s, theirPrice(n));
  if (n.mode === 'takas' && n.trade) {
    // fark negatifse (takas aracı daha değerli) farkı biz öderiz
    const diff = theirPrice(n) - n.trade.value * MODE_FACTOR.takas;
    if (diff < 0 && -diff > s.cash) return 'Fark için kasa yetmiyor';
  }
  return null;
}

export function acceptTheirs(s: GameState) {
  const n = s.negotiation!;
  say(n, 'Tamam, anlaştık.', 'me');
  deal(s, n.current);
}

export function setMode(s: GameState, mode: PayMode) {
  const n = s.negotiation!;
  if (!n.modes.includes(mode) || n.result) return;
  n.mode = mode;
  const tip: Record<PayMode, string> = {
    nakit: 'Ödeme: nakit.',
    kapora: `Ödeme: ${money(KAPORA)} kapora şimdi, kalanı yarın 13:00. Alıcı vazgeçerse kapora sende.`,
    senet:
      n.side === 'alis'
        ? `Ödeme: %${SENET_DOWN_BUY * 100} peşin, kalanı 12 gün vadeli senet. Fiyat %7 farklı.`
        : `Ödeme: %${SENET_DOWN_SELL * 100} peşin, kalanı 10 gün vadeli senet. Fiyat %7 farklı, ödenmeme riski var.`,
    takas: 'Ödeme: alıcının aracı takasa girer, farkı nakit.',
  };
  say(n, tip[mode], 'sys');
}

export function leave(s: GameState, byThem = false) {
  const n = s.negotiation!;
  if (!byThem) say(n, 'Kalksın, sağlıcakla.', 'me');
  n.result = 'left';
  if (n.side === 'alis' && byThem) {
    // satıcı küstü, ilan da gider
    s.gallery.offers = s.gallery.offers.filter((o) => o.id !== n.refId);
  }
  log(s, `${n.npc} ile anlaşma olmadı.`, 'info');
}

export function closeNegotiation(s: GameState) {
  s.negotiation = null;
}

// ───────────── anlaşma ─────────────
function deal(s: GameState, base: number) {
  const n = s.negotiation!;
  const price = shownPrice(n, base);
  n.result = 'deal';
  n.dealPrice = price;
  if (n.side === 'alis') executeBuy(s, n, price);
  else executeSell(s, n, price);
}

function executeBuy(s: GameState, n: Negotiation, price: number) {
  const o = s.gallery.offers.find((x) => x.id === n.refId)!;
  const v = o.vehicle;
  if (n.mode === 'senet') {
    const down = round(price * SENET_DOWN_BUY, 1000);
    addCash(s, -down, 'arac', `${v.title} peşinat`);
    addNote(s, { direction: 'borc', amount: price - down, dueDay: s.day + 12, counterparty: o.seller, reason: `${v.title} senedi` });
  } else {
    addCash(s, -price, 'arac', `${v.title} alış`);
  }
  v.status = 'stokta';
  v.boughtFor = price;
  v.daysInStock = 0;
  s.gallery.vehicles.push(v);
  s.gallery.offers = s.gallery.offers.filter((x) => x.id !== o.id);
  adjTrust(s, 1);
  say(n, `${v.title} ${ek(money(price), 'e')} senin. Anahtar teslim.`, 'sys');
  log(s, `${v.title} ${ek(o.seller, 'den')} ${ek(money(price), 'e')} alındı (${MODE_LABEL[n.mode]}).`, 'good');
}

function finishSale(s: GameState, v: Vehicle, price: number, buyer: string) {
  rememberSale(s, v, price, buyer);
  payConsignor(s, v);
  v.status = 'satildi';
  v.soldFor = price;
  v.listPrice = null;
  v.deposit = null;
  adjTrust(s, 2);
}

function executeSell(s: GameState, n: Negotiation, price: number) {
  const v = carById(s, n.refId)!;
  const hiddenHit = v.hidden.reduce((a, d) => a + d.valueHit, 0);
  switch (n.mode) {
    case 'nakit':
      if (v.hidden.length && chance(s, n.arch === 'supheci' ? 0.8 : 0.5)) {
        say(n, `"Bir de benim ustaya gösterelim." ${n.npc} aracı ekspertize götürüyor.`, 'sys');
        queueEvent(s, 'alici_ekspertiz', { carId: v.id, buyer: n.npc, price, cut: round(hiddenHit * 0.9, 1000) });
        return;
      }
      addCash(s, price, 'arac', `${v.title} satışı (${n.npc})`);
      finishSale(s, v, price, n.npc);
      say(n, `Para sayıldı: ${money(price)}. Hayırlı olsun!`, 'sys');
      log(s, `${v.title} ${ek(n.npc, 'e')} ${ek(money(price), 'e')} satıldı.`, 'good');
      return;
    case 'kapora':
      v.status = 'kaporali';
      v.deposit = { amount: KAPORA, price, buyer: n.npc, dueDay: s.day + 1 };
      addCash(s, KAPORA, 'arac', `${v.title} kapora (${n.npc})`);
      say(n, `${money(KAPORA)} kapora alındı, kalanı yarın 13:00'te.`, 'sys');
      log(s, `${v.title} için ${ek(n.npc, 'den')} kapora alındı.`, 'info');
      return;
    case 'senet': {
      const down = round(price * SENET_DOWN_SELL, 1000);
      addCash(s, down, 'arac', `${v.title} peşinat (${n.npc})`);
      addNote(s, { direction: 'alacak', amount: price - down, dueDay: s.day + 10, counterparty: n.npc, reason: `${v.title} senedi`, defaultRisk: Math.min(0.8, n.buyerRisk + (v.hidden.length ? 0.25 : 0)) });
      finishSale(s, v, price, n.npc);
      say(n, `${money(down)} peşin alındı, ${money(price - down)} senede bağlandı.`, 'sys');
      log(s, `${v.title} ${ek(n.npc, 'e')} senetle satıldı (${money(price)}).`, 'good');
      return;
    }
    case 'takas': {
      const t = n.trade!;
      const diff = price - t.value;
      addCash(s, diff, 'arac', `${v.title} takas farkı (${n.npc})`);
      t.vehicle.status = 'stokta';
      t.vehicle.boughtFor = t.value;
      t.vehicle.daysInStock = 0;
      s.gallery.vehicles.push(t.vehicle);
      finishSale(s, v, price, n.npc);
      say(n, `Takas tamam: ${t.vehicle.title} galeriye geldi, fark ${money(diff)}.`, 'sys');
      log(s, `${v.title} takasla satıldı; ${t.vehicle.title} stoğa girdi.`, 'good');
      return;
    }
  }
}

/** Takasa gelen aracı ustaya göster: bulunan kusur takas değerinden düşülür. */
export function peekTrade(s: GameState) {
  const n = s.negotiation!;
  const t = n.trade!;
  const before = t.vehicle.hidden.reduce((a, d) => a + d.valueHit, 0);
  peek(s, t.vehicle);
  const found = before - t.vehicle.hidden.reduce((a, d) => a + d.valueHit, 0);
  if (found > 0) {
    t.value = round(t.value - found * 0.6, 1000);
    say(n, `Usta takas aracında ${ek(money(found), 'lik')} kusur buldu. ${n.npc} söylene söylene takas değerini ${ek(money(t.value), 'e')} indirdi.`, 'sys');
  } else say(n, 'Usta takas aracına baktı, bir şey bulamadı.', 'sys');
}
