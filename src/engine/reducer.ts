import { afterStep } from './systems/career';
import { canMini, MINI, playMini, type MiniId } from './systems/mini';
import { canTakeOpp, canTezgah, doTezgah, takeOpp, touch } from './systems/rhythm';
import { advance, maybeFinalize, startNextDay } from './clock';
import { DAY_END } from './constants';
import { clearRule, ensureDefsLoaded, resolveEvent } from './events';
import { addCash, CARD_REST, cleanName, log, pullQueue } from './helpers';
import type { BizId, Branch, ExtraKey, FacilityKey, GameState, PayMode, SemtId } from './types';
import * as tesis from './systems/tesis';
import * as sube from './systems/sube';
import * as kulup from './systems/kulup';
import * as transfer from './systems/transfer';
import type { ClubKit, Formation, HalfTalk } from './types';
import * as biz from './systems/business';
import * as neg from './systems/negotiation';
import * as staff from './systems/staff';
import { canContinueSeason, canDiscount, canPayNote, continueSeason, discountNote, payNote } from './systems/finance';
import { diff } from './difficulty';
import { galleryOpen, canExpertise, canList, canOfferExpertise, canQuickSell, canRepair, carById, doExpertise, doList, doOfferExpertise, doQuickSell, doRepair, offerById } from './systems/gallery';
import * as dayi from './systems/dayi';
import * as lig from './systems/lig';
import * as kompleks from './systems/kompleks';
import * as sonsuz from './systems/sonsuz';
import * as kontrat from './systems/kontrat';
import * as arsa from './systems/arsa';
import * as anlik from './systems/anlik';
import * as gelistir from './systems/gelistir';
import * as sponsor from './systems/sponsor';
import * as malzeme from './systems/malzeme';
import type { GearId } from './systems/malzeme';
import type { AnlikId } from './systems/anlik';
import * as koleksiyon from './systems/koleksiyon';
import { canMaintain, canUpgrade, doMaintain, doUpgrade } from './systems/pitch';
import * as tasinma from './systems/tasinma';
import * as meydan from './systems/meydan';
import * as kantin from './systems/kantin';
import * as abone from './systems/abone';
import * as cosku from './systems/cosku';
import { setOto } from './systems/otobakim';
import * as odul from './systems/odul';
import * as kapanis from './systems/kapanis';
import type { MenuKey } from './types';

export type Action =
  | { type: 'TICK'; minutes: number; ff?: boolean }
  | { type: 'OPP_TAKE'; id: string }
  | { type: 'TEZGAH'; served: number; best: number }
  | { type: 'MINI'; id: MiniId; score: number }
  | { type: 'END_DAY' }
  | { type: 'RESOLVE'; choice: number }
  | { type: 'START_NEXT_DAY' }
  | { type: 'CONTINUE_SEASON' }
  | { type: 'SET_PRICE'; price: number }
  | { type: 'SET_BOOKING_POLICY'; policy: 'sor' | 'yaz' | 'kapora' }
  | { type: 'SET_AUTO_MAINT'; on: boolean }
  | { type: 'SET_CANCEL_RULE'; rule: 'kabul' | 'bul' }
  | { type: 'ABONE_CANCEL'; id: string }
  | { type: 'CHEER' }
  | { type: 'AD_BONUS' }
  | { type: 'CLOSE_DAY' }
  | { type: 'RULE_CLEAR'; id: string }
  | { type: 'MAINTAIN'; key: FacilityKey }
  | { type: 'BIZ_OPEN'; id: BizId; senet: boolean }
  | { type: 'BIZ_UPGRADE'; id: BizId }
  | { type: 'BIZ_MAINTAIN'; id: BizId }
  | { type: 'UPGRADE'; key: FacilityKey }
  | { type: 'EXTRA_BUY'; key: ExtraKey }
  | { type: 'EXTRA_MAINT' }
  | { type: 'BRANCH_OPEN'; semt: SemtId; manager: Branch['manager'] }
  | { type: 'BRANCH_UPGRADE'; id: string }
  | { type: 'BRANCH_MAINT'; id: string }
  | { type: 'BRANCH_DEAL'; id: string; deal: 'maas' | 'yuzde' | 'kira' }
  | { type: 'ARSA_BUY' }
  | { type: 'ANLIK'; id: AnlikId }
  | { type: 'SAHA_ADI'; name: string }
  | { type: 'FAC_STEP'; key: FacilityKey }
  | { type: 'SPONSOR_ACCEPT'; id: string }
  | { type: 'SPONSOR_DECLINE'; id: string }
  | { type: 'GEAR_BUY'; id: GearId }
  | { type: 'LIDER'; op: 'hire' | 'fire' | 'calm' }
  | { type: 'ARSA_SELL' }
  | { type: 'CONTRACT_ACCEPT'; id: string }
  | { type: 'CONTRACT_DECLINE'; id: string }
  | { type: 'CONTRACT_CANCEL'; id: string }
  | { type: 'CONTRACT_DELIVER'; id: string; vehicleId: string }
  | { type: 'KOMPLEKS_BUILD'; senet?: boolean }
  | { type: 'CHEST_OPEN' }
  | { type: 'KOMPLEKS_MAINT' }
  | { type: 'BIZ_ADDON'; id: BizId; addon: string }
  | { type: 'BIZ_MODE'; id: BizId; mode: string }
  | { type: 'TIRES_BUY'; n: number }
  | { type: 'WASH_GALLERY' }
  | { type: 'CLUB_FOUND'; name: string; color: string }
  | { type: 'CLUB_BUY'; id: string; haggle: boolean }
  | { type: 'CLUB_SELL'; id: string }
  | { type: 'CLUB_TACTIC'; tactic: 'savunma' | 'dengeli' | 'hucum' }
  | { type: 'CLUB_LIVE_SEEN' }
  | { type: 'CLUB_COLOR'; color: string }
  | { type: 'MENU_STOCK'; item: MenuKey }
  | { type: 'MENU_PRICE'; item: MenuKey; price: number }
  | { type: 'CLUB_LIST'; id: string }
  | { type: 'CLUB_RENAME'; name: string }
  | { type: 'CLUB_KIT'; kit: Partial<ClubKit> }
  | { type: 'CLUB_FORMATION'; formation: Formation }
  | { type: 'CLUB_XI_SWAP'; a: string; b: string }
  | { type: 'CLUB_XI_AUTO' }
  | { type: 'CLUB_SUB'; out: string; in: string }
  | { type: 'CLUB_TALK'; talk: HalfTalk | null }
  | { type: 'CLUB_FRIENDLY'; level: kulup.FriendlyLevel }
  | { type: 'CLUB_DUEL'; code: string }
  | { type: 'CLUB_GUIDE_SEEN' }
  | { type: 'CLUB_TRAIN'; id: string }
  | { type: 'CLUB_CAPTAIN'; id: string }
  | { type: 'PLAYER_EDIT'; id: string; name?: string; no?: number }
  | { type: 'TRF_SCOUT' }
  | { type: 'TRF_NEG_START'; id: string }
  | { type: 'TRF_NEG_OFFER'; amount: number }
  | { type: 'TRF_NEG_ACCEPT' }
  | { type: 'TRF_NEG_PROMISE' }
  | { type: 'TRF_NEG_GIFT' }
  | { type: 'TRF_NEG_LEAVE' }
  | { type: 'CAR_EXPERTISE'; id: string }
  | { type: 'CAR_REPAIR'; id: string; defectId: string }
  | { type: 'CAR_LIST'; id: string; price: number }
  | { type: 'CAR_UNLIST'; id: string }
  | { type: 'CAR_QUICK_SELL'; id: string }
  | { type: 'DAYI_BORROW' }
  | { type: 'LIG_START' }
  | { type: 'DAYI_DEPOSIT'; amount: number }
  | { type: 'NOTE_PAY'; id: string }
  | { type: 'NOTE_DISCOUNT'; id: string }
  | { type: 'OFFER_EXPERTISE'; id: string }
  | { type: 'NEG_START_BUY'; id: string }
  | { type: 'NEG_OFFER'; amount: number }
  | { type: 'NEG_LAST_PRICE' }
  | { type: 'NEG_ACCEPT' }
  | { type: 'NEG_MODE'; mode: PayMode }
  | { type: 'NEG_LEAVE' }
  | { type: 'NEG_CLOSE' }
  | { type: 'NEG_PEEK' }
  | { type: 'HIRE'; id: string }
  | { type: 'FIRE'; id: string }
  | { type: 'TIP'; id: string }
  | { type: 'RAISE'; id: string }
  | { type: 'CAR_REPAIR_INHOUSE'; id: string; defectId: string }
  | { type: 'CAR_PEEK'; id: string }
  | { type: 'OFFER_PEEK'; id: string };

export function step(prev: GameState, action: Action): GameState {
  const next = stepInner(prev, action);
  if (next !== prev) {
    if (action.type !== 'TICK' && action.type !== 'END_DAY' && next.phase === 'playing') touch(next);
    afterStep(prev, next);
    koleksiyon.collect(next);
    if (next.endless && next.phase === 'playing') { sonsuz.rollWeek(next); if (!next.closing) sonsuz.checkWeek(next); }
  }
  return next;
}

function stepInner(prev: GameState, action: Action): GameState {
  if (prev.phase === 'over') {
    if (action.type !== 'CONTINUE_SEASON' || !canContinueSeason(prev)) return prev;
    const s: GameState = structuredClone(prev);
    continueSeason(s, diff(s).debtMul);
    startNextDay(s);
    return s;
  }
  const s: GameState = structuredClone(prev);
  ensureDefsLoaded(s);

  if (action.type === 'START_NEXT_DAY') {
    if (s.phase === 'dayEnd') startNextDay(s);
    return s;
  }
  // gün sonu raporundayken: ödüllü reklam bonusu
  if (action.type === 'AD_BONUS') return s.phase === 'dayEnd' && odul.claimAdBonus(s) ? s : prev;
  // gün sonu raporundan da açılabilir
  if (action.type === 'SET_AUTO_MAINT') {
    if (s.phase === 'over' || !!s.autoMaint === action.on) return prev;
    setOto(s, action.on);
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
        if (n.result || n.askedLast || n.lastMine === null) return prev;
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
      case 'NEG_PEEK':
        if (n.result || !n.trade || staff.canPeek(s, n.trade.vehicle)) return prev;
        neg.peekTrade(s);
        break;
      case 'NEG_CLOSE':
        if (!n.result) return prev;
        neg.closeNegotiation(s);
        pullQueue(s, true);
        maybeFinalize(s);
        break;
      default:
        return prev;
    }
    return s;
  }

  if (action.type === 'RESOLVE') {
    const waiting = new Set(s.eventQueue.map((e) => e.uid));
    const minutes = resolveEvent(s, action.choice);
    // seçimin kendisi yeni kart doğurduysa hemen aç; sırada bekleyenler biraz molayla gelir
    const chained = !!s.eventQueue[0] && !waiting.has(s.eventQueue[0].uid);
    s.cardRest = s.day * 1440 + s.minute + CARD_REST;
    pullQueue(s, chained);
    // Günü bitir ile geçerken karta harcanan süre de hızlı geçer (kapı müşterisi, telefon beklemez)
    if (minutes > 0) advance(s, minutes, !!s.rhythm?.lastFf);
    maybeFinalize(s);
    return s;
  }
  // Devre arası ve maç içi kararlarda, karttan önce oyuncu değişikliği yapılabilir
  if (action.type === 'CLUB_SUB') {
    if (!kulup.LIVE_SUB_CARDS.includes(s.activeEvent?.defId ?? '') || kulup.canSub(s, action.out, action.in)) return prev;
    kulup.substitute(s, action.out, action.in);
    return s;
  }
  // Devre arası konuşması: plan kartından önce seçilir, kart kapanınca uygulanır
  if (action.type === 'CLUB_TALK') {
    if (s.activeEvent?.defId !== 'kulup_devre' || !s.club?.live || (action.talk && !kulup.TALKS[action.talk])) return prev;
    kulup.setTalk(s, action.talk);
    return s;
  }
  // Karar bekleyen olay varken başka iş yapılamaz.
  // Sabah kuyruğa giren kart burada açılmış olabilir: o durumda yeni state'i döndür.
  if (s.activeEvent) return prev.activeEvent ? prev : s;

  if (!galleryOpen(s) && /^(CAR_|OFFER_|NEG_START|WASH_GALLERY)/.test(action.type)) return prev;

  let spend = 0;
  switch (action.type) {
    case 'TICK':
      advance(s, action.minutes, !!action.ff);
      break;
    case 'OPP_TAKE':
      if (canTakeOpp(s, action.id)) return prev;
      spend = takeOpp(s, action.id);
      pullQueue(s, true);
      break;
    case 'MINI':
      if (!MINI[action.id] || canMini(s, action.id)) return prev;
      playMini(s, action.id, action.score);
      spend = 30;
      break;
    case 'TEZGAH':
      if (canTezgah(s)) return prev;
      doTezgah(s, action.served, action.best);
      break;
    case 'END_DAY':
      advance(s, DAY_END - s.minute);
      break;
    case 'RULE_CLEAR':
      if (!clearRule(s, action.id)) return prev;
      log(s, 'Otomatik kural kaldırıldı; kart yine sorulacak.', 'info');
      break;
    case 'CLOSE_DAY':
      // tek dokunuşla gün sonu: hızlı geçiş gibi dükkânın başında değilsin (kaçanlar raporda)
      if (!kapanis.canCloseDay(s)) return prev;
      advance(s, DAY_END - s.minute, true);
      break;
    case 'SET_PRICE':
      s.pitch.basePrice = Math.max(tasinma.priceMin(s), Math.min(tasinma.priceMax(s), Math.round(action.price / 100) * 100));
      for (const sl of s.pitch.slots) if (sl.status === 'bos') sl.price = s.pitch.basePrice;
      break;
    case 'CHEER':
      if (cosku.canCheer(s)) return prev;
      cosku.cheer(s);
      break;
    case 'ABONE_CANCEL':
      if (!abone.cancel(s, action.id)) return prev;
      break;
    case 'SET_CANCEL_RULE':
      s.pitch.cancelRule = action.rule;
      break;
    case 'SET_BOOKING_POLICY':
      s.pitch.bookingPolicy = action.policy;
      break;
    case 'MAINTAIN':
      if (canMaintain(s, action.key)) return prev;
      spend = doMaintain(s, action.key);
      break;
    case 'SPONSOR_ACCEPT':
      if (sponsor.canAccept(s, action.id)) return prev;
      sponsor.accept(s, action.id);
      break;
    case 'LIDER':
      if (action.op === 'hire') { if (kulup.canHireLider(s)) return prev; kulup.hireLider(s); }
      else if (action.op === 'fire') kulup.fireLider(s);
      else { if (!s.club?.lider || s.cash < kulup.CALM_COST) return prev; kulup.calmLider(s); }
      break;
    case 'GEAR_BUY':
      if (malzeme.canBuy(s, action.id)) return prev;
      malzeme.buy(s, action.id);
      break;
    case 'SPONSOR_DECLINE':
      sponsor.decline(s, action.id);
      break;
    case 'FAC_STEP':
      if (gelistir.canStep(s, action.key)) return prev;
      gelistir.doStep(s, action.key);
      break;
    case 'UPGRADE':
      if (canUpgrade(s, action.key)) return prev;
      doUpgrade(s, action.key);
      break;
    case 'EXTRA_BUY':
      if (tesis.canBuyExtra(s, action.key)) return prev;
      tesis.buyExtra(s, action.key);
      break;
    case 'BIZ_ADDON':
      if (biz.canBuyAddon(s, action.id, action.addon)) return prev;
      biz.buyAddon(s, action.id, action.addon);
      break;
    case 'BIZ_MODE':
      if (!biz.owns(s, action.id)) return prev;
      biz.setMode(s, action.id, action.mode);
      break;
    case 'TIRES_BUY':
      if (biz.canBuyTires(s, action.n)) return prev;
      biz.buyTires(s, action.n);
      break;
    case 'WASH_GALLERY':
      if (biz.canWashGallery(s)) return prev;
      spend = biz.washGallery(s);
      break;
    case 'CLUB_FOUND':
      if (kulup.canFound(s)) return prev;
      kulup.foundClub(s, action.name, action.color);
      break;
    case 'CLUB_COLOR':
      if (!s.club || !/^#[0-9a-f]{6}$/i.test(action.color)) return prev;
      s.club.color = action.color;
      break;
    case 'CLUB_BUY':
      if (action.haggle) { if (transfer.canStart(s, action.id)) return prev; transfer.start(s, action.id); break; }
      if (kulup.canBuy(s, action.id)) return prev;
      kulup.buyPlayer(s, action.id, false);
      break;
    case 'CLUB_SELL':
      if (kulup.canSell(s, action.id)) return prev;
      kulup.sellPlayer(s, action.id);
      break;
    case 'CLUB_RENAME':
      if (!s.club) return prev;
      kulup.renameClub(s, action.name);
      break;
    case 'CLUB_KIT':
      if (!s.club) return prev;
      kulup.setKit(s, action.kit);
      break;
    case 'CLUB_FORMATION':
      if (!s.club || !kulup.FORMATIONS[action.formation]) return prev;
      kulup.setFormation(s.club, action.formation);
      break;
    case 'CLUB_XI_SWAP':
      if (!s.club || kulup.canSwap(s.club, action.a, action.b)) return prev;
      kulup.swapXi(s.club, action.a, action.b);
      break;
    case 'CLUB_XI_AUTO':
      if (!s.club) return prev;
      kulup.autoXi(s.club);
      break;
    case 'CLUB_FRIENDLY':
      if (!kulup.FRIENDLY[action.level] || kulup.canFriendly(s)) return prev;
      kulup.startFriendly(s, action.level);
      pullQueue(s, true);
      break;
    case 'CLUB_DUEL': {
      const r = meydan.decodeDuel(action.code);
      if (!r.ok || meydan.canDuel(s, r.team)) return prev;
      meydan.startDuel(s, r.team);
      pullQueue(s, true);
      break;
    }
    case 'CLUB_GUIDE_SEEN':
      if (!s.club || s.club.guide) return prev;
      s.club.guide = true;
      break;
    case 'CLUB_TRAIN':
      if (kulup.canTrain(s, action.id)) return prev;
      kulup.train(s, action.id);
      break;
    case 'CLUB_CAPTAIN':
      if (!s.club) return prev;
      kulup.setCaptain(s, action.id);
      break;
    case 'PLAYER_EDIT':
      if (!s.club) return prev;
      kulup.editPlayer(s, action.id, action.name, action.no);
      break;
    case 'TRF_SCOUT':
      if (!s.club || s.cash < kulup.scoutCost(s.club)) return prev;
      addCash(s, -kulup.scoutCost(s.club), 'kulup', 'Gözlemci: yeni oyuncu listesi');
      kulup.refreshMarket(s);
      break;
    case 'TRF_NEG_START':
      if (transfer.canStart(s, action.id)) return prev;
      transfer.start(s, action.id);
      break;
    case 'TRF_NEG_OFFER':
      if (transfer.canOffer(s, action.amount)) return prev;
      transfer.offer(s, action.amount);
      break;
    case 'TRF_NEG_ACCEPT':
      if (!s.club?.neg || s.club.neg.done || s.cash < s.club.neg.ask) return prev;
      transfer.acceptAsk(s);
      break;
    case 'TRF_NEG_PROMISE':
      if (transfer.canPromise(s)) return prev;
      transfer.promise(s);
      break;
    case 'TRF_NEG_GIFT':
      if (transfer.canGift(s)) return prev;
      transfer.gift(s);
      break;
    case 'TRF_NEG_LEAVE':
      transfer.leave(s);
      break;
    case 'CLUB_LIST':
      if (!s.club) return prev;
      kulup.toggleList(s, action.id);
      break;
    case 'MENU_STOCK':
      if (kantin.canStock(s, action.item)) return prev;
      kantin.stock(s, action.item);
      break;
    case 'MENU_PRICE':
      kantin.setPrice(s, action.item, action.price);
      break;
    case 'CLUB_LIVE_SEEN':
      if (!s.club?.live) return prev;
      s.club.live.seen = true;
      break;
    case 'CLUB_TACTIC':
      if (!s.club) return prev;
      kulup.setTactic(s, action.tactic);
      break;
    case 'BRANCH_OPEN':
      if (sube.canOpenBranch(s, action.semt, action.manager)) return prev;
      sube.openBranch(s, action.semt, action.manager);
      break;
    case 'BRANCH_UPGRADE': {
      const b = sube.branchById(s, action.id);
      if (!b || sube.canUpgradeBranch(s, b)) return prev;
      sube.upgradeBranch(s, b);
      break;
    }
    case 'BRANCH_MAINT': {
      const b = sube.branchById(s, action.id);
      if (!b || sube.canMaintainBranch(s, b)) return prev;
      sube.maintainBranch(s, b);
      break;
    }
    case 'SAHA_ADI': {
      const n = cleanName(action.name).trim();
      if (n.length < 2 || n === s.sahaAdi) return prev;
      s.sahaAdi = n;
      log(s, `Tabelayı astın: ${n}`, 'good');
      break;
    }
    case 'ANLIK':
      if (anlik.take(s, action.id)) return prev;
      break;
    case 'ARSA_BUY':
      if (arsa.canBuy(s)) return prev;
      arsa.buy(s);
      break;
    case 'ARSA_SELL':
      if (arsa.canSell(s)) return prev;
      arsa.sell(s);
      break;
    case 'CONTRACT_ACCEPT': {
      const c = kontrat.contractById(s, action.id);
      if (!c || kontrat.canAccept(s, c)) return prev;
      kontrat.accept(s, c);
      break;
    }
    case 'CONTRACT_DECLINE': {
      const c = kontrat.contractById(s, action.id);
      if (!c || c.status !== 'teklif') return prev;
      kontrat.decline(s, c);
      break;
    }
    case 'CONTRACT_CANCEL': {
      const c = kontrat.contractById(s, action.id);
      if (!c || c.status !== 'aktif') return prev;
      kontrat.cancel(s, c);
      break;
    }
    case 'CONTRACT_DELIVER': {
      const c = kontrat.contractById(s, action.id);
      const v = s.gallery.vehicles.find((x) => x.id === action.vehicleId);
      if (!c || !v || kontrat.canDeliver(s, c, v)) return prev;
      kontrat.deliver(s, c, v);
      break;
    }
    case 'BRANCH_DEAL': {
      const b = sube.branchById(s, action.id);
      if (!b || sube.canSetDeal(s, b, action.deal)) return prev;
      sube.setDeal(s, b, action.deal);
      break;
    }
    case 'CHEST_OPEN':
      if (!s.chests) return prev;
      sonsuz.openChest(s);
      break;
    case 'KOMPLEKS_BUILD':
      if (action.senet ? kompleks.canBuildSenet(s) : kompleks.canBuild(s)) return prev;
      kompleks.build(s, !!action.senet);
      break;
    case 'KOMPLEKS_MAINT':
      if (kompleks.canMaintain(s)) return prev;
      kompleks.maintain(s);
      break;
    case 'EXTRA_MAINT':
      if (tesis.canMaintainExtras(s)) return prev;
      spend = tesis.maintainExtras(s);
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
    case 'LIG_START':
      if (lig.canStartLig(s)) return prev;
      lig.startLig(s);
      break;
    case 'DAYI_BORROW':
      if (dayi.canBorrow(s)) return prev;
      dayi.borrow(s);
      break;
    case 'DAYI_DEPOSIT':
      if (!dayi.depositAmounts(s).includes(action.amount) || dayi.canDeposit(s, action.amount)) return prev;
      dayi.deposit(s, action.amount);
      break;
    case 'OFFER_EXPERTISE': {
      const o = offerById(s, action.id);
      if (!o || canOfferExpertise(s, o)) return prev;
      spend = doOfferExpertise(s, o);
      break;
    }
    case 'BIZ_OPEN':
      if (biz.canOpen(s, action.id, action.senet)) return prev;
      biz.openBiz(s, action.id, action.senet);
      spend = 30;
      break;
    case 'BIZ_UPGRADE':
      if (biz.canUpgradeBiz(s, action.id)) return prev;
      biz.upgradeBiz(s, action.id);
      spend = 30;
      break;
    case 'BIZ_MAINTAIN':
      if (biz.canMaintainBiz(s, action.id)) return prev;
      spend = biz.maintainBiz(s, action.id);
      break;
    case 'HIRE':
      if (staff.canHire(s, action.id)) return prev;
      staff.hire(s, action.id);
      break;
    case 'FIRE':
      if (staff.canFire(s, action.id)) return prev;
      staff.fire(s, action.id);
      break;
    case 'TIP':
      if (staff.canTip(s, action.id)) return prev;
      staff.tip(s, action.id);
      break;
    case 'RAISE':
      if (!staff.staffById(s, action.id)) return prev;
      staff.raise(s, action.id);
      break;
    case 'CAR_REPAIR_INHOUSE': {
      const v = carById(s, action.id);
      const d = v?.revealed.find((x) => x.id === action.defectId);
      if (!v || !d || staff.canInHouseRepair(s, v, d)) return prev;
      staff.inHouseRepair(s, v, d);
      break;
    }
    case 'CAR_PEEK': {
      const v = carById(s, action.id);
      if (!v || v.status !== 'stokta' || staff.canPeek(s, v)) return prev;
      spend = staff.peek(s, v);
      break;
    }
    case 'OFFER_PEEK': {
      const o = offerById(s, action.id);
      if (!o || staff.canPeek(s, o.vehicle)) return prev;
      spend = staff.peek(s, o.vehicle, o);
      break;
    }
    case 'NEG_START_BUY':
      if (neg.canStartBuy(s, action.id)) return prev;
      neg.startBuy(s, action.id);
      return s;
    case 'NOTE_DISCOUNT': {
      const n = s.ledger.notes.find((x) => x.id === action.id);
      if (!n || canDiscount(s, n)) return prev;
      spend = discountNote(s, n);
      break;
    }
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
