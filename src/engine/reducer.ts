import { advance, maybeFinalize, startNextDay } from './clock';
import { DAY_END } from './constants';
import { ensureDefsLoaded, resolveEvent } from './events';
import { pullQueue } from './helpers';
import type { FacilityKey, GameState, PayMode } from './types';
import * as neg from './systems/negotiation';
import { canPayNote, payNote } from './systems/finance';
import { canExpertise, canList, canOfferExpertise, canQuickSell, canRepair, carById, doExpertise, doList, doOfferExpertise, doQuickSell, doRepair, offerById } from './systems/gallery';
import { buyGold, buyStock, canBuyGold, canBuyStock, canSellGold, canSellStock, sellGold, sellStock } from './systems/market';
import { canMaintain, canUpgrade, doMaintain, doUpgrade, PRICE_MAX, PRICE_MIN } from './systems/pitch';

export type Action =
  | { type: 'TICK'; minutes: number }
  | { type: 'END_DAY' }
  | { type: 'RESOLVE'; choice: number }
  | { type: 'START_NEXT_DAY' }
  | { type: 'SET_PRICE'; price: number }
  | { type: 'MAINTAIN'; key: FacilityKey }
  | { type: 'UPGRADE'; key: FacilityKey }
  | { type: 'CAR_EXPERTISE'; id: string }
  | { type: 'CAR_REPAIR'; id: string; defectId: string }
  | { type: 'CAR_LIST'; id: string; price: number }
  | { type: 'CAR_UNLIST'; id: string }
  | { type: 'CAR_QUICK_SELL'; id: string }
  | { type: 'STOCK_BUY'; ticker: string; qty: number }
  | { type: 'STOCK_SELL'; ticker: string; qty: number }
  | { type: 'GOLD_BUY'; grams: number }
  | { type: 'GOLD_SELL'; grams: number }
  | { type: 'NOTE_PAY'; id: string }
  | { type: 'OFFER_EXPERTISE'; id: string }
  | { type: 'NEG_START_BUY'; id: string }
  | { type: 'NEG_OFFER'; amount: number }
  | { type: 'NEG_LAST_PRICE' }
  | { type: 'NEG_ACCEPT' }
  | { type: 'NEG_MODE'; mode: PayMode }
  | { type: 'NEG_LEAVE' }
  | { type: 'NEG_CLOSE' };

export function step(prev: GameState, action: Action): GameState {
  if (prev.phase === 'over') return prev;
  const s: GameState = structuredClone(prev);
  ensureDefsLoaded(s);

  if (action.type === 'START_NEXT_DAY') {
    if (s.phase === 'dayEnd') startNextDay(s);
    return s;
  }
  if (s.phase !== 'playing') return prev;

  // Pazarlık masasındayken sadece pazarlık aksiyonları
  if (s.negotiation) {
    const n = s.negotiation;
    switch (action.type) {
      case 'NEG_OFFER':
        if (n.result || neg.canOffer(s, action.amount)) return prev;
        neg.makeOffer(s, action.amount);
        break;
      case 'NEG_LAST_PRICE':
        if (n.result || n.askedLast) return prev;
        neg.askLastPrice(s);
        break;
      case 'NEG_ACCEPT':
        if (neg.canAcceptTheirs(s)) return prev;
        neg.acceptTheirs(s);
        break;
      case 'NEG_MODE':
        neg.setMode(s, action.mode);
        break;
      case 'NEG_LEAVE':
        if (n.result) return prev;
        neg.leave(s);
        break;
      case 'NEG_CLOSE':
        if (!n.result) return prev;
        neg.closeNegotiation(s);
        pullQueue(s);
        maybeFinalize(s);
        break;
      default:
        return prev;
    }
    return s;
  }

  if (action.type === 'RESOLVE') {
    const minutes = resolveEvent(s, action.choice);
    pullQueue(s);
    if (minutes > 0) advance(s, minutes);
    maybeFinalize(s);
    return s;
  }
  // Karar bekleyen olay varken başka iş yapılamaz.
  if (s.activeEvent) return prev;

  let spend = 0;
  switch (action.type) {
    case 'TICK':
      advance(s, action.minutes);
      break;
    case 'END_DAY':
      advance(s, DAY_END - s.minute);
      break;
    case 'SET_PRICE':
      s.pitch.basePrice = Math.max(PRICE_MIN, Math.min(PRICE_MAX, Math.round(action.price / 100) * 100));
      for (const sl of s.pitch.slots) if (sl.status === 'bos') sl.price = s.pitch.basePrice;
      break;
    case 'MAINTAIN':
      if (canMaintain(s, action.key)) return prev;
      spend = doMaintain(s, action.key);
      break;
    case 'UPGRADE':
      if (canUpgrade(s, action.key)) return prev;
      doUpgrade(s, action.key);
      break;
    case 'CAR_EXPERTISE': {
      const v = carById(s, action.id);
      if (!v || canExpertise(s, v)) return prev;
      spend = doExpertise(s, v);
      break;
    }
    case 'CAR_REPAIR': {
      const v = carById(s, action.id);
      if (!v || canRepair(s, v, action.defectId)) return prev;
      doRepair(s, v, action.defectId);
      break;
    }
    case 'CAR_LIST': {
      const v = carById(s, action.id);
      if (!v || canList(s, v, action.price)) return prev;
      doList(s, v, action.price);
      break;
    }
    case 'CAR_UNLIST': {
      const v = carById(s, action.id);
      if (!v) return prev;
      v.listPrice = null;
      break;
    }
    case 'CAR_QUICK_SELL': {
      const v = carById(s, action.id);
      if (!v || canQuickSell(s, v)) return prev;
      doQuickSell(s, v);
      break;
    }
    case 'STOCK_BUY':
      if (canBuyStock(s, action.ticker, action.qty)) return prev;
      buyStock(s, action.ticker, action.qty);
      break;
    case 'STOCK_SELL':
      if (canSellStock(s, action.ticker, action.qty)) return prev;
      sellStock(s, action.ticker, action.qty);
      break;
    case 'GOLD_BUY':
      if (canBuyGold(s, action.grams)) return prev;
      buyGold(s, action.grams);
      break;
    case 'GOLD_SELL':
      if (canSellGold(s, action.grams)) return prev;
      sellGold(s, action.grams);
      break;
    case 'OFFER_EXPERTISE': {
      const o = offerById(s, action.id);
      if (!o || canOfferExpertise(s, o)) return prev;
      spend = doOfferExpertise(s, o);
      break;
    }
    case 'NEG_START_BUY':
      if (neg.canStartBuy(s, action.id)) return prev;
      neg.startBuy(s, action.id);
      return s;
    case 'NOTE_PAY': {
      const n = s.ledger.notes.find((x) => x.id === action.id);
      if (!n || canPayNote(s, n)) return prev;
      payNote(s, n);
      break;
    }
  }
  if (spend > 0) advance(s, spend);
  maybeFinalize(s);
  return s;
}
