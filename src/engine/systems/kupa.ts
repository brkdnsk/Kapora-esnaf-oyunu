/**
 * Hafta sonu kupası: her lig sezonunda bir kez, 8 takımlı tek maçlık eleme.
 * - Kura sezonun 3. haftasında çekilir; çeyrek, yarı ve final art arda üç cumartesi 15:00'te.
 *   Lig çarşamba ve pazar oynandığı için fikstürle çakışmaz.
 * - Maçlar ilçe stadında, tarafsız sahada: iç saha avantajı ve gişe yok. Bu yüzden cumartesi
 *   bizim halı sahada kurulan mahalle turnuvasıyla da çakışmaz (o saha işi, bu kulüp işi).
 * - Beraberlikte uzatma yok, seri penaltı: bizim vuruşlar var olan penaltı kartıyla atılır.
 * - Ödül: tur başına para, finalde güven (itibar), yarı final ve şampiyonlukta birkaç gün saha talebi.
 * - Kupa kartları lige taşınmaz; ligde cezalı oyuncu kupada da oynamaz.
 */
import { addCash, adjTrust, clamp, log, queueEvent, weekday } from '../helpers';
import { rand } from '../rng';
import type { Club, ClubCup, GameState, LiveMatch } from '../types';
import { add, ensureLive, kickoff, onPitch, poisson, queueLive } from './mac';
import { applyInjuries, MATCH_HOUR, playedIds, RIVAL_A, RIVAL_B, teamPower, tierBase } from './kulup';

export const CUP_TEAMS = 8;
export const CUP_ROUNDS = ['Çeyrek final', 'Yarı final', 'Final'];
/** Kura bu lig haftasından sonra çekilir */
export const CUP_DRAW_WEEK = 3;
export const CUP_WEEKDAY = 5; // cumartesi
/** Tur kazanınca ödül (lig basamağıyla çarpılır) */
export const CUP_PRIZE = [3000, 5000, 10000];
/** Saha talebi: yarı final ve şampiyonluk */
export const CUP_BUZZ = { semi: { mul: 1.05, days: 3 }, champ: { mul: 1.1, days: 5 } };
/** Rakip penaltıcının isabeti */
const OPP_PEN = 0.75;

function hash(a: number, b: number) {
  let h = (a ^ 0x2c1b3c6d) + b * 0x297a2d39;
  h = Math.imul(h ^ (h >>> 16), 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

const seasonNo = (c: Club) => c.history.length + 1;
export const cupOf = (s: GameState) => s.club?.cup;
/** Bugün bizim kupa maçımız var mı */
export const isCupDay = (s: GameState) => {
  const k = s.club?.cup;
  return !!k && !k.out && k.round < 3 && k.days[k.round] === s.day;
};
/** Kupa talebi çarpanı (saha) */
export const cupDemandMul = (s: GameState) => {
  const k = s.club?.cup;
  return k && (k.buzzUntil ?? 0) >= s.day ? k.buzzMul ?? 1 : 1;
};

/** Bir turun eşleşmeleri: kura indeksleri. Önceki turun kazananları sırayla eşleşir */
export function pairsOf(k: ClubCup, round: number): [number, number][] {
  const ids = round === 0 ? k.teams.map((_, i) => i) : (k.res[round - 1] ?? []).map((r) => r.w);
  const out: [number, number][] = [];
  for (let i = 0; i + 1 < ids.length; i += 2) out.push([ids[i], ids[i + 1]]);
  return out;
}
export const myIndex = (k: ClubCup) => k.teams.findIndex((t) => t.me);
/** Sıradaki rakibimiz (kura belli değilse yok) */
export function nextCupOpp(k: ClubCup) {
  if (k.out || k.round >= 3) return undefined;
  const me = myIndex(k);
  const pr = pairsOf(k, k.round).find((p) => p.includes(me));
  return pr ? k.teams[pr[0] === me ? pr[1] : pr[0]] : undefined;
}

/** Kura: biz, ligden 3 rakip, üst ligden 2, alttan 2. Güçler sabit (yerel hash: RNG akışı kaymaz) */
export function drawCup(s: GameState) {
  const c = s.club!;
  const H = (i: number) => hash(s.seed + s.day * 31, i);
  const league = c.table.filter((t) => !t.me).sort((a, b) => H(a.name.length * 7 + a.power) - H(b.name.length * 7 + b.power)).slice(0, 3);
  const taken = c.table.map((t) => t.name.split(' ')[0]);
  const fresh = (i: number) => {
    for (let j = 0; j < 40; j++) {
      const a = RIVAL_A[Math.floor(H(100 + i * 41 + j) * RIVAL_A.length)];
      if (taken.includes(a)) continue;
      taken.push(a);
      return `${a} ${RIVAL_B[Math.floor(H(200 + i * 13 + j) * RIVAL_B.length)]}`;
    }
    return `Kupa Karması ${i}`;
  };
  const up = Math.min(5, c.tier + 1);
  const teams: ClubCup['teams'] = [
    { name: c.name, power: 0, me: true },
    ...league.map((t) => ({ name: t.name, power: t.power })),
    ...[0, 1].map((i) => ({ name: fresh(i), power: Math.round(tierBase(up) + (up === c.tier ? 4 : 0) + H(300 + i) * 8 - 4) })),
    ...[2, 3].map((i) => ({ name: fresh(i), power: Math.round(tierBase(c.tier) - 8 + H(300 + i) * 8 - 4) })),
  ];
  // kura torbası: sıralamayı hash karıştırır
  const order = teams.map((t, i) => ({ t, r: H(400 + i) })).sort((a, b) => a.r - b.r).map((x) => x.t);
  const days: number[] = [];
  for (let d = s.day + 2; days.length < 3; d++) if (weekday(d) === CUP_WEEKDAY) days.push(d);
  c.cup = { season: seasonNo(c), teams: order, res: [], days, round: 0 };
  const opp = nextCupOpp(c.cup)!;
  log(s, `Hafta sonu kupasının kurası çekildi: çeyrek finalde rakibin ${opp.name}. Cumartesi ${MATCH_HOUR}:00, ilçe stadında.`, 'good');
  queueEvent(s, 'kupa_kura', { opp: opp.name, day: days[0] });
}

/** Gün sonu: kura zamanı geldiyse çek */
export function cupDailyClose(s: GameState) {
  const c = s.club;
  if (!c) return;
  const k = c.cup;
  if (k && k.round < 3) return;
  if (k && k.season === seasonNo(c)) return;
  if (c.week < CUP_DRAW_WEEK) return;
  drawCup(s);
}

/** Saatlik: kupa günü 15:00. Elendiysek tur kendi kendine oynanır. true: kulüp maçı başladı */
export function cupHourly(s: GameState, H: number): boolean {
  const c = s.club, k = c?.cup;
  if (!c || !k || H !== MATCH_HOUR || k.round >= 3 || k.days[k.round] !== s.day) return false;
  if (k.out) { playRound(s, c, k); return false; }
  if (c.live?.day === s.day) return false;
  const opp = nextCupOpp(k)!;
  const me = myIndex(k);
  const pr = pairsOf(k, k.round).find((p) => p.includes(me))!;
  kickoff(s, c, { opp: opp.name, home: pr[0] === me, pow: opp.power, cup: { round: k.round } });
  return true;
}

/** İki rakibin maçı anında biter; berabere biterse penaltılar */
function simTie(s: GameState, k: ClubCup, a: number, b: number, mine?: { gf: number; ga: number; pf?: number; pa?: number; meFirst: boolean }) {
  if (mine) {
    const [ag, bg, pa, pb] = mine.meFirst ? [mine.gf, mine.ga, mine.pf, mine.pa] : [mine.ga, mine.gf, mine.pa, mine.pf];
    const w = ag > bg || (ag === bg && (pa ?? 0) > (pb ?? 0)) ? a : b;
    return { a, b, ag, bg, ...(pa !== undefined ? { pa, pb } : {}), w };
  }
  const A = k.teams[a].power, B = k.teams[b].power;
  const ag = poisson(s, 1.25 * Math.pow(A / B, 1.6) + 0.07), bg = poisson(s, 1.25 * Math.pow(B / A, 1.6) + 0.07);
  if (ag !== bg) return { a, b, ag, bg, w: ag > bg ? a : b };
  const pa = 3 + Math.floor(rand(s) * 3);
  let pb = 3 + Math.floor(rand(s) * 3);
  if (pb === pa) pb = rand(s) < 0.5 ? pa - 1 : pa + 1;
  return { a, b, ag, bg, pa, pb, w: pa > pb ? a : b };
}

/** Turun bütün maçlarını yazar (bizimki verildiyse onu kullanır), sonraki tura geçer */
function playRound(s: GameState, c: Club, k: ClubCup, mine?: { gf: number; ga: number; pf?: number; pa?: number }) {
  const me = myIndex(k);
  k.res[k.round] = pairsOf(k, k.round).map(([a, b]) => simTie(s, k, a, b, mine && (a === me || b === me) ? { ...mine, meFirst: a === me } : undefined));
  const done = k.round;
  k.round++;
  if (k.round >= 3) {
    const w = k.res[2][0].w;
    k.champ = k.teams[w].name;
    if (!k.teams[w].me) log(s, `Hafta sonu kupasını ${k.champ} kazandı.`, 'info');
  } else if (k.out) log(s, `Kupa ${CUP_ROUNDS[done].toLowerCase()} sonuçları geldi; ${CUP_ROUNDS[k.round].toLowerCase()} cumartesi.`, 'info');
}

/** 90 dakika bitti: berabereyse seri penaltı, değilse tur sonucu */
export function finishCupMatch(s: GameState, c: Club, L: ReturnType<typeof ensureLive>) {
  const k = c.cup;
  if (L.gf === L.ga && !L.so) {
    L.so = { me: [], op: [] };
    L.phase = 'penalti';
    L.pen = { min: 90, taker: takerAt(c, L, 0) };
    add(L, 90, 'penalti', true, `${L.gf}-${L.ga} bitti, uzatma yok: seri penaltılar! İlk vuruş ${L.pen.taker}.`);
    queueLive(s, 'kulup_penalti', { taker: L.pen.taker, so: true });
    return;
  }
  L.phase = 'bitti';
  const pf = L.so ? L.so.me.filter(Boolean).length : undefined, pa = L.so ? L.so.op.filter(Boolean).length : undefined;
  const win = L.gf > L.ga || (L.gf === L.ga && (pf ?? 0) > (pa ?? 0));
  add(L, 90, 'bitis', true, `Maç bitti: ${c.name} ${L.gf}-${L.ga} ${L.opp}${L.so ? ` (penaltılar ${pf}-${pa})` : ''}. ${win ? 'Tur bizim!' : 'Kupaya veda.'}`);
  const played = playedIds(L);
  for (const p of c.players) if (played.has(p.id)) p.mood = clamp(p.mood + (win ? 4 : -3), 10, 100);
  applyInjuries(s, c, L);
  if (!k || k.out || k.round >= 3) return; // kupa silinmiş ya da eski kayıt
  const round = k.round;
  if (!win) k.out = true;
  playRound(s, c, k, { gf: L.gf, ga: L.ga, pf, pa });
  if (!win) { log(s, `${c.name} kupaya ${CUP_ROUNDS[round].toLowerCase()} turunda veda etti.`, 'bad'); return; }
  const prize = CUP_PRIZE[round] * c.tier;
  addCash(s, prize, 'kulup', `Kupa ${CUP_ROUNDS[round].toLowerCase()} primi`);
  if (round === 1) { adjTrust(s, 1); k.buzzUntil = s.day + CUP_BUZZ.semi.days - 1; k.buzzMul = CUP_BUZZ.semi.mul; }
  if (round === 2) {
    adjTrust(s, 3);
    k.buzzUntil = s.day + CUP_BUZZ.champ.days - 1;
    k.buzzMul = CUP_BUZZ.champ.mul;
    log(s, `KUPA BİZİM! ${c.name} hafta sonu kupasını kaldırdı. Mahalle sahaya akın edecek.`, 'good');
  } else log(s, `${c.name} ${CUP_ROUNDS[round].toLowerCase()} turunu geçti, ${CUP_ROUNDS[round + 1].toLowerCase()} gelecek cumartesi.`, 'good');
}

/** Seri penaltıda sıradaki vurucu: forvet ve orta sahalardan güçlüden zayıfa */
function takerAt(c: Club, L: LiveMatch, i: number) {
  const on = onPitch(c, L).sort((a, b) => 'FODK'.indexOf(a.pos) - 'FODK'.indexOf(b.pos) || b.p.power - a.p.power);
  return on.length ? on[i % on.length].p.name.split(' ')[0] : 'Bizimki';
}

/** Seri bitti mi: 5'er vuruş, öncesinde yetişilemez fark; sonra ani ölüm */
export function shootoutDone(so: { me: boolean[]; op: boolean[] }) {
  const n = Math.min(so.me.length, so.op.length);
  const a = so.me.slice(0, n).filter(Boolean).length, b = so.op.slice(0, n).filter(Boolean).length;
  if (n < 5) return a > b + (5 - n) || b > a + (5 - n);
  return a !== b;
}

/** Seri penaltıda bizim vuruş, ardından rakibinki */
export function shootoutKick(s: GameState, c: Club, L: ReturnType<typeof ensureLive>, dir: 'sol' | 'orta' | 'sag') {
  const so = L.so!;
  const keeper = (['sol', 'sol', 'orta', 'sag', 'sag'] as const)[Math.floor(rand(s) * 5)];
  const taker = L.pen!.taker;
  const miss = dir !== 'orta' && rand(s) < 0.1;
  const goal = !miss && keeper !== dir;
  so.me.push(goal);
  add(L, 90, goal ? 'penalti' : 'kacti', true, goal ? `${taker} attı! (${so.me.filter(Boolean).length}-${so.op.filter(Boolean).length})` : miss ? `${taker} direğe nişanladı, dışarı!` : `${taker} vurdu, kaleci KURTARDI!`, taker);
  const opGoal = rand(s) < OPP_PEN;
  so.op.push(opGoal);
  add(L, 90, opGoal ? 'penalti' : 'kurtaris', !opGoal, opGoal ? `Rakip de attı. (${so.me.filter(Boolean).length}-${so.op.filter(Boolean).length})` : `Rakip kaçırdı, kalecimiz doğru köşede! (${so.me.filter(Boolean).length}-${so.op.filter(Boolean).length})`);
  if (shootoutDone(so)) { finishCupMatch(s, c, L); return { goal, keeper }; }
  L.pen = { min: 90, taker: takerAt(c, L, so.me.length) };
  queueLive(s, 'kulup_penalti', { taker: L.pen.taker, so: true });
  return { goal, keeper };
}

/** Kulüp gücüne göre rakibin kâğıt üstü durumu (arayüz) */
export const cupEdge = (s: GameState, c: Club, pow: number) => teamPower(s, c) - pow;
