import { rollJobs } from './systems/career';
import { ensureNumbers, ensurePot } from './systems/kulup';
import { DAY_START, MATCH_HOURS } from './constants';
import { applyPerks } from './systems/defter';
import { rollWeek } from './systems/sonsuz';
import { log } from './helpers';
import { money } from './format';
import { DIFFICULTY, type Difficulty } from './difficulty';
import type { GameState, Legacy, Team } from './types';
import { applyLegacy, buildLegacy, DISTRICTS, relocateSeed } from './systems/tasinma';
import { emptySlot, generateSlots } from './systems/pitch';
import { addNote, netWorth } from './systems/finance';
import { initMarket } from './systems/market';
import { ensureTeams } from './systems/takim';
import { galleryMorning } from './systems/gallery';
import { makeStaff } from './systems/staff';

function regularTeams(): Team[] {
  const t = (id: string, name: string, captain: string, weekday: number, hour: number, price: number, reliability: number, satisfaction: number): Team => ({
    id, name, captain, regular: true, weekday, hour, price, reliability, satisfaction, active: true,
  });
  return [
    t('t1', 'Tornacılar Spor', 'Hakan', 0, 21, 2300, 0.9, 60),
    t('t2', 'Hastane FK', 'Dr. Emre', 2, 20, 2400, 0.82, 55),
    t('t3', 'Taksiciler Gücü', 'Volkan', 4, 22, 2300, 0.66, 50),
    t('t4', 'Yazılımcılar United', 'Kerem', 5, 20, 2600, 0.95, 52),
    t('t5', 'Çarşı Veteranlar', 'Selim Abi', 6, 19, 2200, 0.85, 58),
  ];
}

export function newGame(seed = Math.floor(Math.random() * 1e9), difficulty: Difficulty = 'normal', partner = 'Elif', perks: string[] = [], _endless = true, miras?: Legacy): GameState {
  const D = DIFFICULTY[difficulty];
  const s: GameState = {
    version: 3,
    difficulty,
    seed,
    rng: seed | 0,
    day: 1,
    minute: DAY_START,
    cash: D.startCash,
    trust: D.trust,
    satisfaction: 48,
    protests: 0,
    pitch: {
      basePrice: 2500,
      facilities: {
        zemin: { level: 1, condition: 38 },
        isik: { level: 1, condition: 62 },
        soyunma: { level: 1, condition: 45 },
        kantin: { level: 1, condition: 70 },
      },
      slots: MATCH_HOURS.map((h) => emptySlot(h, 2500)),
      teams: regularTeams(),
      kantinBoostDays: 0,
      curfewTonight: false,
      rainTonight: false,
    },
    gallery: {
      vehicles: [
        {
          id: 'c1',
          title: '2014 Dizel Sedan',
          segment: 'Orta',
          year: 2014,
          km: 186000,
          fuel: 'Dizel · Manuel',
          color: 'Gümüş gri',
          marketValue: 470000,
          boughtFor: 455000,
          hidden: [{ id: 'd1', part: 'sanziman', label: 'Şanzıman sesi (3-4 vites)', repairCost: 42000, valueHit: 75000 }],
          revealed: [{ id: 'd2', part: 'boya', label: 'Sağ arka çamurluk boyalı', repairCost: 9000, valueHit: 12000 }],
          expertiseDone: false,
          listPrice: 480000,
          daysInStock: 23,
          status: 'stokta',
          repairReadyDay: null,
          deposit: null,
          soldFor: null,
        },
      ],
      offers: [],
      capacity: 3,
      index: 1,
      indexHistory: [1],
      indexShock: 0,
    },
    negotiation: null,
    staff: [],
    candidates: [],
    candidatesDay: 1,
    ledger: { notes: [], tx: [] },
    market: initMarket(),
    activeEvent: null,
    eventQueue: [],
    cooldowns: {},
    log: [],
    phase: 'playing',
    closing: false,
    dayStartCash: D.startCash,
    report: null,
    outcome: null,
    uidCounter: 0,
  };

  addNote(s, { direction: 'borc', amount: 35000 * D.debtMul, dueDay: 4, counterparty: 'Lastikçi Rıza', reason: 'Geçen ayın lastik senedi' });
  addNote(s, { direction: 'borc', amount: 80000 * D.debtMul, dueDay: 6, counterparty: 'Oto pazarı Cevdet', reason: 'Sedan senedi 1/3' });
  addNote(s, { direction: 'borc', amount: 140000 * D.debtMul, dueDay: 11, counterparty: 'Oto pazarı Cevdet', reason: 'Sedan senedi 2/3' });
  addNote(s, { direction: 'borc', amount: 160000 * D.debtMul, dueDay: 17, counterparty: 'Oto pazarı Cevdet', reason: 'Sedan senedi 3/3' });
  addNote(s, { direction: 'borc', amount: 120000 * D.debtMul, dueDay: 24, counterparty: 'Esnaf Kooperatifi', reason: 'Kredi taksiti' });
  addNote(s, { direction: 'alacak', amount: 5000, dueDay: 5, counterparty: 'Taksiciler Gücü', reason: '2 maçlık veresiye', defaultRisk: 0.3 });

  s.staff.push({
    id: 'p0', name: 'Cemil', role: 'sahaci', skill: 68, temper: 0.5, wage: 1100, expect: 1250, mood: 40,
    days: 40, absentToday: false, lowMoodDays: 0, bio: 'Dayının zamanından kalma. Sahayı avucunun içi gibi bilir, ama huysuz.',
  });
  s.candidates = [
    makeStaff(s, 'usta', 'hi', { name: 'Rıfat' }),
    makeStaff(s, 'usta', 'lo', { name: 'Emir' }),
    makeStaff(s, 'sahaci', 'mid', { name: 'Nuri' }),
  ];
  ensureTeams(s);
  applyPerks(s, perks);
  if (miras) applyLegacy(s, miras);
  generateSlots(s);
  galleryMorning(s);
  rollJobs(s);
  s.life = { partner, huzur: 55, stage: 'yok', loveDay: 2, lastDay: 0, kerem: null, done: [] };
  s.dayStartNet = Math.round(netWorth(s));
  if (miras) log(s, `${DISTRICTS[miras.to].name}: yeni semt, yeni kepenk. ${DISTRICTS[miras.to].rule}`, 'info');
  else log(s, 'Dükkanın kepengini açtın. Kolay gelsin.', 'info');
  log(s, `İlk senet ${s.ledger.notes[0].dueDay}. gün: Lastikçi Rıza, ${money(s.ledger.notes[0].amount)}.`, 'warn');
  // Oyun 30. günde bitmez: bölümler hedef, her 30 günde yeni mevsim ve senetler, her hafta üç hedef
  s.endless = true;
  s.chapter = 1;
  s.seasonTarget = 0;
  rollWeek(s);
  return s;
}

/**
 * Tesisi sat, yeni semtte baştan kur: rütbe, dükkânlar ve para kalır; yanına yalnızca küçük miras geçer.
 * capital=true: küçük sermaye ve 1 sadık takım; false: 2 sadık takım. perks: Usta defterinin avantajları.
 */
export function relocate(prev: GameState, capital: boolean, perks: string[] = []): GameState {
  const L = buildLegacy(prev, capital);
  return newGame(relocateSeed(prev), prev.difficulty ?? 'normal', prev.life?.partner ?? 'Elif', perks, true, L);
}

/**
 * Eski sürümden gelen kaydı yeni koda hazırlar. Yeni alanların çoğu isteğe bağlı olduğundan
 * burada yalnızca eksik kalırsa ekranı ya da motoru bozacak yerler tamamlanır.
 */
export function upgradeSave(s: GameState): GameState {
  ensureTeams(s);
  // eski kulüplerde forma numarası yok
  if (s.club) { ensureNumbers(s.club); ensurePot(s.club); }
  // eski yapıdaki oyun: devam eden sezon artık bölüm hedefi, 30. günde bitmez
  if (!s.endless && s.phase !== 'over') {
    s.endless = true;
    s.chapter = s.season ?? 1;
  }
  return s;
}
