import { BAL } from '../constants';
import { money } from '../format';
import { addCash, clamp, log } from '../helpers';
import { chance, gauss, pick, randRange } from '../rng';
import type { GameState, Market, Stock } from '../types';

// Tüm şirketler kurgusaldır.
export function initMarket(): Market {
  const mk = (ticker: string, name: string, sector: string, price: number, vol: number, drift: number): Stock => ({
    ticker, name, sector, price, prevClose: price, vol, drift, pendingShock: 0, history: [price],
  });
  return {
    stocks: [
      mk('AKGDA', 'Akçınar Gıda', 'Gıda', 48.6, 0.018, 0.0008),
      mk('YTENR', 'Yıldıztepe Enerji', 'Enerji', 22.4, 0.032, 0.0006),
      mk('KPINS', 'Kaplanlar İnşaat', 'İnşaat', 13.9, 0.045, 0),
      mk('DNLOJ', 'Deniztaşı Lojistik', 'Lojistik', 86.2, 0.024, 0.0006),
      mk('SRTKS', 'Sarıkaya Tekstil', 'Tekstil', 31.5, 0.038, -0.0004),
    ],
    holdings: {},
    goldPrice: 4150,
    goldPrev: 4150,
    goldHistory: [4150],
    goldGrams: 0,
    goldAvgCost: 0,
    pending: [],
  };
}

export const stockBy = (s: GameState, t: string) => s.market.stocks.find((x) => x.ticker === t)!;
export const goldBuyPrice = (s: GameState) => s.market.goldPrice * (1 + BAL.goldSpread / 2);
export const goldSellPrice = (s: GameState) => s.market.goldPrice * (1 - BAL.goldSpread / 2);

export function portfolioValue(s: GameState) {
  let v = s.market.goldGrams * goldSellPrice(s);
  for (const [t, h] of Object.entries(s.market.holdings)) v += h.qty * stockBy(s, t).price;
  return v;
}

export const isSessionOpen = (s: GameState) => s.minute >= BAL.stockOpen && s.minute < BAL.stockClose;
export const isJewelerOpen = (s: GameState) => s.minute >= BAL.goldOpen && s.minute < BAL.goldClose;

export function canBuyStock(s: GameState, ticker: string, qty: number): string | null {
  if (!isSessionOpen(s)) return 'Seans kapalı (10:00–18:00)';
  if (qty <= 0) return 'Adet gir';
  const cost = qty * stockBy(s, ticker).price * (1 + BAL.stockCommission);
  if (s.cash < cost) return 'Kasada yeterli para yok';
  return null;
}
export function buyStock(s: GameState, ticker: string, qty: number) {
  const st = stockBy(s, ticker);
  const cost = qty * st.price * (1 + BAL.stockCommission);
  addCash(s, -cost, 'borsa', `${ticker} alış ${qty} lot`);
  const h = s.market.holdings[ticker] ?? { qty: 0, avgCost: 0 };
  h.avgCost = (h.avgCost * h.qty + cost) / (h.qty + qty);
  h.qty += qty;
  s.market.holdings[ticker] = h;
}

export function canSellStock(s: GameState, ticker: string, qty: number): string | null {
  if (!isSessionOpen(s)) return 'Seans kapalı (10:00–18:00)';
  const h = s.market.holdings[ticker];
  if (!h || h.qty < qty || qty <= 0) return 'Elinde yeterli lot yok';
  return null;
}
export function sellStock(s: GameState, ticker: string, qty: number) {
  const st = stockBy(s, ticker);
  const net = qty * st.price * (1 - BAL.stockCommission);
  const h = s.market.holdings[ticker];
  h.qty -= qty;
  if (h.qty === 0) delete s.market.holdings[ticker];
  s.market.pending.push({ amount: Math.round(net), day: s.day + BAL.settlementDays });
  log(s, `${ticker} ${qty} lot satıldı. ${money(net)} T+2 takasla ${s.day + BAL.settlementDays}. gün hesaba geçer.`, 'info');
}

export function canBuyGold(s: GameState, grams: number): string | null {
  if (!isJewelerOpen(s)) return 'Kuyumcu kapalı (09:00–20:00)';
  if (grams <= 0) return 'Gram gir';
  if (s.cash < grams * goldBuyPrice(s)) return 'Kasada yeterli para yok';
  return null;
}
export function buyGold(s: GameState, grams: number) {
  const cost = grams * goldBuyPrice(s);
  addCash(s, -cost, 'altin', `${grams} gr altın alış`);
  const m = s.market;
  m.goldAvgCost = (m.goldAvgCost * m.goldGrams + cost) / (m.goldGrams + grams);
  m.goldGrams += grams;
}
export function canSellGold(s: GameState, grams: number): string | null {
  if (!isJewelerOpen(s)) return 'Kuyumcu kapalı (09:00–20:00)';
  if (grams <= 0 || s.market.goldGrams < grams) return 'Elinde yeterli altın yok';
  return null;
}
export function sellGold(s: GameState, grams: number) {
  addCash(s, grams * goldSellPrice(s), 'altin', `${grams} gr altın bozduruldu`);
  s.market.goldGrams -= grams;
  if (s.market.goldGrams <= 0) { s.market.goldGrams = 0; s.market.goldAvgCost = 0; }
}

const NEWS_POS = ['{n} yeni bir ihale aldı', '{n} beklentinin üstünde bilanço açıkladı', '{n} için hedef fiyat yükseltildi', '{n} yurt dışı anlaşması imzaladı'];
const NEWS_NEG = ['{n} hakkında vergi incelemesi söylentisi', '{n} zayıf bilanço açıkladı', '{n} büyük ortağı hisse sattı', '{n} fabrikasında üretim durdu'];

/** Sabah: haber akışı (her zaman doğru değil!) */
export function morningNews(s: GameState) {
  for (const p of s.market.pending.filter((x) => x.day <= s.day)) {
    addCash(s, p.amount, 'borsa', 'Takas: hisse satış bedeli');
    log(s, `Takastan ${money(p.amount)} hesaba geçti.`, 'good');
  }
  s.market.pending = s.market.pending.filter((x) => x.day > s.day);

  if (chance(s, 0.4)) {
    const st = pick(s, s.market.stocks);
    const dir = chance(s, 0.5) ? 1 : -1;
    const mag = randRange(s, 0.04, 0.08);
    const truthful = chance(s, 0.7);
    st.pendingShock += truthful ? dir * mag : -dir * mag * 0.4;
    const tpl = pick(s, dir > 0 ? NEWS_POS : NEWS_NEG);
    log(s, `📰 ${tpl.replace('{n}', st.name)} (${st.ticker})`, 'info');
  }
}

/** Gün sonu: kapanış fiyatları */
export function marketDailyClose(s: GameState) {
  const mkt = 0.0004 + gauss(s) * 0.012;
  for (const st of s.market.stocks) {
    const r = clamp(st.drift + mkt + st.vol * gauss(s) + st.pendingShock, -0.1, 0.1); // %10 tavan/taban
    st.pendingShock = 0;
    st.prevClose = st.price;
    st.price = Math.max(1, Math.round(st.price * Math.exp(r) * 100) / 100);
    st.history.push(st.price);
    if (st.history.length > 30) st.history.shift();
  }
  const m = s.market;
  m.goldPrev = m.goldPrice;
  m.goldPrice = Math.round(m.goldPrice * Math.exp(0.0006 + 0.009 * gauss(s)));
  m.goldHistory.push(m.goldPrice);
  if (m.goldHistory.length > 30) m.goldHistory.shift();
}
