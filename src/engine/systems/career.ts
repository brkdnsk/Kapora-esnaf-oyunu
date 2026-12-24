/**
 * Kariyer: esnaf rütbesi (puan + kalıcı ayrıcalıklar), günün işleri (her gün 3 küçük hedef)
 * ve bölümlere ayrılmış sezonlar. Ana RNG'ye dokunmaz; denge simülasyonları bozulmaz.
 */
import { addCash, adjTrust, log } from '../helpers';
import type { GameState } from '../types';
import { xpMul } from './defter';
import { galleryOpen, marketOpen } from './gallery';
import { ek } from '../tr';

// ───────────── rütbe ─────────────
export interface Rank { name: string; xp: number; perk: string }
export const RANKS: Rank[] = [
  { name: 'Çırak', xp: 0, perk: 'Dayının dükkânı emanet.' },
  { name: 'Kalfa', xp: 250, perk: 'Galeriye +1 araç yeri.' },
  { name: 'Usta', xp: 800, perk: 'Ekspertiz %30 ucuz: eksperler seni tanıyor.' },
  { name: 'Esnaf', xp: 1800, perk: 'Alıcılar %10 daha sık uğrar.' },
  { name: 'Esnaf ağası', xp: 2800, perk: 'Her gece +1 esnaf güveni.' },
  { name: 'Çarşı reisi', xp: 4000, perk: 'Dükkân kirası %20 indirimli.' },
  { name: 'Semt büyüğü', xp: 6000, perk: 'Alıcılar artık %20 daha sık uğrar.' },
  { name: 'Şehir esnafı', xp: 9000, perk: 'Dükkân kirası %35 indirimli.' },
  { name: 'Duayen', xp: 13000, perk: 'Ekspertiz yarı fiyatına.' },
  { name: 'Yaşayan efsane', xp: 18000, perk: 'Her gece +2 esnaf güveni.' },
];

export const xpOf = (s: GameState) => s.career?.xp ?? 0;
export const rankIndex = (s: GameState) => {
  const xp = xpOf(s);
  let i = 0;
  while (i + 1 < RANKS.length && xp >= RANKS[i + 1].xp) i++;
  return i;
};
export const rankOf = (s: GameState) => RANKS[rankIndex(s)];
/** Sonraki rütbeye ilerleme 0..1 (son rütbede 1) */
export function rankProgress(s: GameState) {
  const i = rankIndex(s);
  if (i === RANKS.length - 1) return { pct: 1, need: 0, next: null as Rank | null };
  const a = RANKS[i].xp, b = RANKS[i + 1].xp;
  return { pct: (xpOf(s) - a) / (b - a), need: b - xpOf(s), next: RANKS[i + 1] };
}

// ayrıcalıklar (diğer sistemler çağırır)
export const perkExpertise = (s: GameState) => (rankIndex(s) >= 8 ? 0.5 : rankIndex(s) >= 2 ? 0.7 : 1);
export const perkBuyers = (s: GameState) => (rankIndex(s) >= 6 ? 1.2 : rankIndex(s) >= 3 ? 1.1 : 1);
export const perkRent = (s: GameState) => (rankIndex(s) >= 7 ? 0.65 : rankIndex(s) >= 5 ? 0.8 : 1);

function ensure(s: GameState) {
  s.career ??= { xp: 0, jobsDay: 0, jobs: [], sales: 0, buys: 0, deals: 0 };
  return s.career;
}

export function gainXp(s: GameState, n: number) {
  const c = ensure(s);
  const before = rankIndex(s);
  c.xp += Math.round(n * xpMul(s));
  const after = rankIndex(s);
  for (let i = before + 1; i <= after; i++) {
    log(s, `Rütbe atladın: ${RANKS[i].name}! ${RANKS[i].perk}`, 'good');
    if (i === 1) s.gallery.capacity += 1;
  }
}

// ───────────── günün işleri ─────────────
export type JobKind = 'sell' | 'buy' | 'deal' | 'matches' | 'maint' | 'kantin' | 'bizIncome' | 'plusDay' | 'trust' | 'cashAbove' | 'cheer' | 'list';
/** tip: öğretici hedefin nasıl yapılacağı (ilk günler) */
export interface Job { kind: JobKind; target: number; done: boolean; tip?: string }

const tx = (s: GameState, cat: string, sign: 1 | -1) =>
  s.ledger.tx.filter((t) => t.day === s.day && t.category === cat && Math.sign(t.amount) === sign).reduce((a, t) => a + Math.abs(t.amount), 0);

export function jobText(j: Job): string {
  switch (j.kind) {
    case 'sell': return j.target > 1 ? `${j.target} araç sat` : 'Bir araç sat';
    case 'buy': return 'Oto pazarından araç al';
    case 'deal': return 'Bir pazarlıkta anlaş';
    case 'matches': return `Akşam ${j.target} maç oynat`;
    case 'maint': return 'Sahaya ya da dükkâna bakım yap';
    case 'kantin': return `Kantinden ${fmt(j.target)} ciro`;
    case 'bizIncome': return `Dükkânlardan ${fmt(j.target)} ciro`;
    case 'plusDay': return 'Günü artıda kapat';
    case 'trust': return `Esnaf güvenini ${ek(j.target, 'e')} çıkar`;
    case 'cashAbove': return `Kasayı ${fmt(j.target)} üstünde kapat`;
    case 'cheer': return 'Bir maçta tribünü coştur';
    case 'list': return 'Galerideki aracı ilana koy';
  }
}
const fmt = (n: number) => `${Math.round(n).toLocaleString('tr-TR')} ₺`;

/** İlerleme: [şu an, hedef] */
export function jobProgress(s: GameState, j: Job): [number, number] {
  const c = ensure(s);
  switch (j.kind) {
    case 'sell': return [c.sales, j.target];
    case 'buy': return [c.buys, j.target];
    case 'deal': return [c.deals, j.target];
    case 'matches': return [s.pitch.slots.filter((x) => x.status === 'oynandi').length, j.target];
    case 'maint': return [tx(s, 'bakim', -1) > 0 ? 1 : 0, 1];
    case 'kantin': return [tx(s, 'kantin', 1), j.target];
    case 'bizIncome': return [Object.values(s.biz ?? {}).reduce((a, b) => a + (b?.todayIncome ?? 0), 0), j.target];
    case 'plusDay': return [Math.max(0, s.cash - s.dayStartCash), 1];
    case 'trust': return [Math.floor(s.trust), j.target];
    case 'cashAbove': return [Math.max(0, s.cash), j.target];
    case 'cheer': return [s.pitch.slots.filter((x) => (x.cheer ?? 0) > 0).length, j.target];
    case 'list': return [s.gallery.vehicles.some((v) => v.status !== 'satildi' && v.listPrice) ? 1 : 0, 1];
  }
}

/**
 * İlk üç günün elle yazılmış öğretici hedefleri: oyunun temel hareketlerini sırayla gösterir
 * (bakım, maç, coşturma, kantin, artı gün, ilan). Yalnız ilk sezonun ilk bölümünde.
 */
export const TUTORIAL_JOBS: Record<number, Job[]> = {
  1: [
    { kind: 'maint', target: 1, done: false, tip: 'Tesisler panelinden zemine bakım yap: maçlar daha çok gelir.' },
    { kind: 'matches', target: 2, done: false, tip: 'Akşam en az iki maç oynansın; saatleri boş bırakma.' },
    { kind: 'cheer', target: 1, done: false, tip: 'Maç oynanırken sahaya dokun: tribün coşar, bahşiş gelir.' },
  ],
  2: [
    { kind: 'kantin', target: 1000, done: false, tip: 'Maç saatinde tezgâha geç ya da kantinci tut: kantin cirosu artar.' },
    { kind: 'matches', target: 3, done: false, tip: 'Üç maç: düzenli gelen takım abone olmak ister.' },
    { kind: 'plusDay', target: 1, done: false, tip: 'Masrafı geliri geçmesin; gün sonunda kasa artıda olsun.' },
  ],
  3: [
    { kind: 'list', target: 1, done: false, tip: 'Galeri artık senin: sedanı fiyatıyla ilana koy, alıcı gelsin.' },
    { kind: 'cheer', target: 1, done: false, tip: 'Akşam maçında tribünü bir kez daha coştur.' },
    { kind: 'plusDay', target: 1, done: false, tip: 'Günü artıda kapat; senet günü yaklaşıyor.' },
  ],
};
export const isTutorialDay = (s: GameState) => !s.district && (s.season ?? 1) === 1 && (s.chapter ?? 1) === 1 && !!TUTORIAL_JOBS[s.day];
/** Gün sonunda değerlendirilen işler */
const AT_CLOSE: JobKind[] = ['plusDay', 'cashAbove'];

/** Ana RNG'yi bozmadan güne özel sabit seçim */
function hash(a: number, b: number) {
  let h = (a ^ 0x9e3779b9) + b * 0x85ebca6b;
  h = Math.imul(h ^ (h >>> 16), 0x7feb352d);
  h = Math.imul(h ^ (h >>> 15), 0x846ca68b);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

export function rollJobs(s: GameState) {
  const c = ensure(s);
  if (c.jobsDay === s.day) return;
  if (isTutorialDay(s)) {
    c.jobs = TUTORIAL_JOBS[s.day].map((j) => ({ ...j }));
    c.jobsDay = s.day;
    c.xp0 = c.xp;
    c.sales = 0;
    c.buys = 0;
    c.deals = 0;
    return;
  }
  const sn = s.season ?? 1;
  const ownsBiz = Object.keys(s.biz ?? {}).length > 0;
  const pool: Job[] = [
    { kind: 'sell', target: sn >= 3 ? 2 : 1, done: false },
    { kind: 'buy', target: 1, done: false },
    { kind: 'deal', target: 1, done: false },
    { kind: 'matches', target: Math.min(5, 3 + Math.floor(sn / 2)), done: false },
    { kind: 'maint', target: 1, done: false },
    { kind: 'kantin', target: 1500 + 500 * sn, done: false },
    { kind: 'plusDay', target: 1, done: false },
    { kind: 'trust', target: Math.min(100, Math.floor(s.trust) + 2), done: false },
    { kind: 'cashAbove', target: Math.max(10000, Math.round((s.cash + 8000) / 1000) * 1000), done: false },
  ];
  if (!galleryOpen(s)) pool.splice(0, 3); // galeri açılmadan satış/alış/pazarlık görevi yok
  else if (!marketOpen(s)) pool.splice(1, 1); // pazar açılmadan alış görevi yok
  if (ownsBiz) pool.push({ kind: 'bizIncome', target: 2500 * Object.keys(s.biz ?? {}).length, done: false });
  const jobs: Job[] = [];
  let k = 0;
  while (jobs.length < 3 && k < 50) {
    const j = pool[Math.floor(hash(s.seed + k * 7919, s.day) * pool.length)];
    k++;
    if (!jobs.some((x) => x.kind === j.kind)) jobs.push(j);
  }
  c.jobs = jobs;
  c.jobsDay = s.day;
  c.xp0 = c.xp;
  c.sales = 0;
  c.buys = 0;
  c.deals = 0;
}

export const JOB_XP = 15;
export const ALL_JOBS_CASH = 1500;
export const ALL_JOBS_XP = 25;

function checkJobs(s: GameState, closing: boolean) {
  const c = ensure(s);
  if (c.jobsDay !== s.day) return;
  for (const j of c.jobs) {
    if (j.done) continue;
    if (!closing && AT_CLOSE.includes(j.kind)) continue;
    const [v, t] = jobProgress(s, j);
    if (v >= t) {
      j.done = true;
      gainXp(s, JOB_XP);
      adjTrust(s, 1);
      log(s, `Günün işi tamam: ${jobText(j)}. +${JOB_XP} puan`, 'good');
      if (c.jobs.every((x) => x.done)) {
        addCash(s, ALL_JOBS_CASH, 'yan_gelir', 'Günün bütün işleri: dayıdan harçlık');
        const wk = Math.floor((s.day - 1) / 7);
        if (c.starsWeek !== wk) { c.starsWeek = wk; c.stars = 0; }
        if (c.allDay !== s.day) { c.allDay = s.day; c.stars = (c.stars ?? 0) + 1; }
        gainXp(s, ALL_JOBS_XP);
        log(s, `Günün üç işi de bitti! Dayıdan ${fmt(ALL_JOBS_CASH)} harçlık, +${ALL_JOBS_XP} puan.`, 'good');
      }
    }
  }
}

/** Her adımdan sonra: satış/alış/anlaşma sayaçları, puan ve günün işleri */
export function afterStep(prev: GameState, s: GameState) {
  const c = ensure(s);
  if (s.phase === 'playing') rollJobs(s);
  for (const v of s.gallery.vehicles) {
    const was = prev.gallery.vehicles.find((x) => x.id === v.id);
    if (!was && v.boughtFor > 0) {
      c.buys++;
      gainXp(s, 5);
    }
    if (was && was.status !== 'satildi' && v.status === 'satildi' && v.soldFor != null) {
      c.sales++;
      c.tot = { ...(c.tot ?? { sales: 0, matches: 0 }), sales: (c.tot?.sales ?? 0) + 1 };
      const profit = v.soldFor - v.boughtFor;
      gainXp(s, 15 + Math.max(0, Math.min(25, profit / 4000)));
    }
  }
  if (prev.negotiation && !prev.negotiation.result && s.negotiation?.result === 'deal') c.deals++;
  if (prev.day === s.day) {
    const played = s.pitch.slots.filter((x) => x.status === 'oynandi' && prev.pitch.slots.find((y) => y.hour === x.hour)?.status !== 'oynandi').length;
    if (played) c.tot = { ...(c.tot ?? { sales: 0, matches: 0 }), matches: (c.tot?.matches ?? 0) + played };
  }
  const ownedBefore = Object.keys(prev.biz ?? {}).length;
  const ownedNow = Object.keys(s.biz ?? {}).length;
  if (ownedNow > ownedBefore) gainXp(s, 40 * (ownedNow - ownedBefore));
  if (s.phase === 'playing' && !s.closing) checkJobs(s, false);
}

/** Gün kapanışında (rapordan önce) */
export function careerDayClose(s: GameState) {
  checkJobs(s, false);
  checkJobs(s, true);
  if (s.cash > s.dayStartCash) gainXp(s, 5);
  if (rankIndex(s) >= 4) adjTrust(s, rankIndex(s) >= 9 ? 2 : 1);
}

// ───────────── bölümler ─────────────
export interface Chapter { n: number; title: string; goal: string; target: number; needBiz: number; needBranches?: number; needTier?: number }
export const CHAPTERS: Chapter[] = [
  { n: 1, title: 'Batmamak', goal: '30 gün ayakta kal, net durumu artıya çevir.', target: 0, needBiz: 0 },
  { n: 2, title: 'Borçtan kurtul', goal: 'Yeni senetleri çevir, net 100 bine çık.', target: 100000, needBiz: 0 },
  { n: 3, title: 'Büyü', goal: 'En az 2 dükkân aç, net 200 bine çık.', target: 200000, needBiz: 2 },
  { n: 4, title: 'Çarşının ağası', goal: '3 dükkânın hepsi senin olsun, net 300 bin.', target: 300000, needBiz: 3 },
  { n: 5, title: 'Zincir kur', goal: 'Üç semtin üçünde de şuben olsun, net 600 bine çık.', target: 600000, needBiz: 3, needBranches: 3 },
  { n: 6, title: 'Kupayı getir', goal: 'Kulübün Amatör Süper Lig\'e çıksın, net 1 milyona ulaş.', target: 1000000, needBiz: 3, needBranches: 3, needTier: 3 },
];
/** Bölüm şartlarının listesi: net hedef dışındakiler (dükkân, şube, lig) */
export function chapterReqs(s: GameState, ch: Chapter) {
  const out: { label: string; cur: number; need: number; ok: boolean }[] = [];
  if (ch.needBiz) out.push({ label: 'Dükkân', cur: bizCount(s), need: ch.needBiz, ok: bizCount(s) >= ch.needBiz });
  if (ch.needBranches) { const n = s.branches?.length ?? 0; out.push({ label: 'Şube', cur: n, need: ch.needBranches, ok: n >= ch.needBranches }); }
  if (ch.needTier) { const n = s.club?.tier ?? 0; out.push({ label: 'Kulübün ligi', cur: n, need: ch.needTier, ok: n >= ch.needTier }); }
  return out;
}
export function chapterOf(sn: number): Chapter {
  return CHAPTERS[sn - 1] ?? { n: sn, title: 'Serbest sezon', goal: `Kariyer tamam. Rekor için: net ${fmt(200000 * (sn - 1))}.`, target: 200000 * (sn - 1), needBiz: 0 };
}
export const FINAL_CHAPTER = CHAPTERS.length;
export const bizCount = (s: GameState) => Object.keys(s.biz ?? {}).length;

/** Şu anki bölüm: yeni yapıda kendi sayacı, eski kayıtlarda sezon */
export const chapterNo = (s: GameState) => s.chapter ?? s.season ?? 1;
/** Bölümün koşulları bu gece tuttu mu (1. bölüm: 30 gün ayakta kal ve net artıda) */
export function chapterDone(s: GameState, nw: number) {
  const ch = chapterOf(chapterNo(s));
  if (ch.n === 1 && s.day < 30) return false;
  return nw >= ch.target && chapterReqs(s, ch).every((r) => r.ok);
}
