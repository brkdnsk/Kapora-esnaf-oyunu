/**
 * Canlı maç. Maç parça parça oynanır: düdük → 45' → karar → ... → 90'.
 * - Olaylar (sarı, kırmızı, sakatlık, rakibin kırmızısı, penaltı) dakikasıyla çekilir; araları gol simülasyonu doldurur.
 * - İkinci yarıda kırmızı, sakatlık ve penaltıda maç durur, karar oyuncuya geçer. İlk yarıda hoca kendi halleder.
 * - Sahadaki 11 `live.xi` içindedir; kulübün kayıtlı kadrosuna dokunulmaz.
 */
import { clamp, log, uid } from '../helpers';
import { finishDuel } from './meydan';
import { pick, rand, randInt, randRange } from '../rng';
import type { Club, GameState, LeagueTeam, LiveEvent, LiveMatch, Player } from '../types';
import { CAPTAIN_BONUS, contrib, FORMATIONS, isFit, lineupSlots, type Pos } from './kadro';
import { finishFriendly } from './hazirlik';
import { afterMyMatch, endLeagueSeason, LIDER_HOME, nextMatch, weeksOf } from './kulup';
import { lv } from './tesis';
import { AN_DAMPEN, applyTalk, planAnlar, startAn } from './kritik';
import { finishCupMatch, shootoutKick } from './kupa';

export const MAX_SUBS = 3;
/** Bu kartlar açıkken değişiklik yapılabilir */
export const LIVE_SUB_CARDS = ['kulup_devre', 'kulup_olay'];
/** Sezonda bu kadar sarıda bir maç ceza */
export const YELLOW_BAN = 4;
/** İkinci yarıya giren taze oyuncu daha diri, 30 yaş üstü yorulur */
export const FRESH_LEGS = 1.07;
export const OLD_LEGS = 0.95;
const TEN_MEN = 0.94;
const NO_KEEPER = 0.85;

const first = (p?: Player) => p?.name.split(' ')[0] ?? 'Bizimki';
const byId = (c: Club, id: string | null | undefined) => (id ? c.players.find((p) => p.id === id) : undefined);
const OPP_NAMES = ['onların forveti', 'rakibin 10 numarası', 'rakip kaptan', 'onların sağ açığı', 'rakibin golcüsü'];

export function poisson(s: GameState, lambda: number) {
  const L = Math.exp(-Math.max(0, lambda));
  let k = 0, p = 1;
  do { k++; p *= rand(s); } while (p > L && k < 9);
  return k - 1;
}

/** Eski kayıtta yarım kalan maçın eksik alanlarını tamamlar */
export function ensureLive(c: Club, L: LiveMatch) {
  if (!L.xi) {
    L.xi = lineupSlots(c).map((x) => ({ id: x.p?.id ?? null, pos: x.pos }));
    L.start = L.xi.filter((x) => x.id).length;
    if (L.phase === 'devre') L.t = 45;
  }
  L.subs ??= 0;
  L.out ??= []; L.yellow ??= []; L.red ??= []; L.hurt ??= [];
  return L as LiveMatch & Required<Pick<LiveMatch, 'xi' | 'subs' | 'out' | 'yellow' | 'red' | 'hurt'>>;
}
type Live = ReturnType<typeof ensureLive>;

/** Sahadaki oyuncular (yuva sırasıyla) */
export const onPitch = (c: Club, L: LiveMatch) => (L.xi ?? []).flatMap((x, i) => { const p = byId(c, x.id); return p ? [{ ...x, i, p }] : []; });
/** Oyuna girebilecek yedekler */
export const liveBench = (c: Club, L: LiveMatch) => c.players.filter((p) => isFit(p) && !L.xi?.some((x) => x.id === p.id) && !L.out?.includes(p.id));
export const subsLeft = (L: LiveMatch) => MAX_SUBS - (L.subs ?? 0);

const legs = (p: Player, fresh: boolean | undefined, half2: boolean) => (!half2 ? 1 : fresh ? FRESH_LEGS : p.age >= 30 ? OLD_LEGS : 1);
export function livePower(s: GameState, c: Club, L: LiveMatch) {
  const on = onPitch(c, L), half2 = (L.t ?? 0) >= 45;
  if (!on.length) return 10;
  const avg = on.reduce((a, x) => a + contrib(x.p, x.pos) * legs(x.p, x.fresh, half2), 0) / 11;
  const start = L.start ?? 11;
  const short = (start < 11 ? 0.85 : 1) * Math.pow(TEN_MEN, Math.max(0, start - on.length));
  const keeper = L.xi!.some((x) => x.pos === 'K' && x.id) ? 1 : NO_KEEPER;
  return avg * short * keeper + lv(s, 'fizyo') * 0.6 + (on.some((x) => x.id === c.captain) ? CAPTAIN_BONUS : 0);
}
export const oppPower = (c: Club, L: LiveMatch) => (L.pow ?? c.table.find((t) => t.name === L.opp)?.power ?? 45) * Math.pow(0.9, L.oppRed ?? 0);

/** 90 dakikalık gol beklentisi */
export function lambdas(s: GameState, c: Club, L: LiveMatch) {
  const adj = L.adj ?? { att: 0, def: 0, pow: 1 };
  const me = livePower(s, c, L) * adj.pow, op = oppPower(c, L), home = L.home;
  // kupa tarafsız sahada: iki taraf da deplasman sayılmaz
  const [bf, ba] = L.cup ? [1.25, 1.25] : home ? [1.35, 1.15] : [1.15, 1.35];
  let lf = bf * Math.pow(me / op, 1.6) + (L.cup ? 0.07 : home ? 0.15 + (c.lider ? LIDER_HOME : 0) : 0);
  let la = ba * Math.pow(op / me, 1.6) + (L.cup ? 0.07 : home ? 0 : 0.15);
  const [att, def] = c.tactic === 'hucum' ? [0.35, 0.3] : c.tactic === 'savunma' ? [-0.3, -0.35] : [0, 0];
  const F = FORMATIONS[c.formation ?? '4-4-2'];
  lf += att + adj.att + F.att; la += def + adj.def + F.def;
  return [Math.max(0.1, lf), Math.max(0.1, la)] as const;
}

export const add = (L: LiveMatch, min: number, kind: LiveEvent['kind'], me: boolean, text: string, who?: string) => { L.events.push({ min, kind, me, text, ...(who ? { who } : {}) }); };

/** Olaysız geçen dakikalar: goller ve ufak anlar. hi: son olay dakikası */
function playSpan(s: GameState, c: Club, L: Live, from: number, to: number, hi: number) {
  if (to <= from || hi <= from) return;
  // kritik anlar golün bir kısmını kendisi üretir: düz akış o kadar seyrelir
  const k = L.anlar?.length ? AN_DAMPEN : 1;
  const [lf, la] = lambdas(s, c, L).map((x) => x * k);
  const on = onPitch(c, L), len = to - from;
  const who = (pos: Pos[]) => { const w = on.filter((x) => pos.includes(x.pos)); const pool = w.length ? w : on; return first(pool[Math.floor(rand(s) * pool.length)]?.p); };
  const at = () => randInt(s, from + 1, hi);
  const ev: LiveEvent[] = [];
  const gf = poisson(s, (lf * len) / 90), ga = poisson(s, (la * len) / 90);
  for (let i = 0; i < gf; i++) {
    const w = who(['F', 'O']);
    ev.push({ min: at(), kind: 'gol', me: true, who: w, text: pick(s, [`GOOOL! ${w} köşeye bıraktı!`, `${w} kafayla vurdu, top ağlarda!`, `${w} ceza sahası dışından füze gibi! GOL!`, `Karambol, son dokunuş ${w}: GOL!`]) });
  }
  for (let i = 0; i < ga; i++) ev.push({ min: at(), kind: 'gol', me: false, text: pick(s, [`Gol yedik, ${pick(s, OPP_NAMES)} boş kaldı.`, `Savunma uyudu, ${pick(s, OPP_NAMES)} affetmedi.`, `Kalecimiz topu elinden kaçırdı, gol.`]) });
  L.gf += gf; L.ga += ga;
  const kinds = ['kacti', 'kurtaris', 'kenar', 'kacti_opp'];
  const start = randInt(s, 0, kinds.length - 1);
  const n = Math.round((randRange(s, 1.6, 3.6) * len) / 45);
  for (let i = 0; i < n; i++) {
    const k = kinds[(start + i) % kinds.length], min = at();
    if (k === 'kacti') ev.push({ min, kind: 'kacti', me: true, text: pick(s, [`${who(['F'])} kaleciyle karşı karşıya, dışarı! Tribün ellerini başına koydu.`, `${who(['O'])} uzaktan denedi, top üst direği yaladı.`, `${who(['F'])} boş kaleye vuramadı, inanılır gibi değil!`]) });
    else if (k === 'kurtaris') ev.push({ min, kind: 'kurtaris', me: true, text: pick(s, [`${who(['K'])} uçtu, gol çizgisinden çıkardı!`, `${who(['K'])} birebirde kapattı, tribün ayakta.`]) });
    else if (k === 'kacti_opp') ev.push({ min, kind: 'kurtaris', me: false, text: pick(s, ['Rakip direğe nişanladı, top auta çıktı. Ucuz kurtulduk.', 'Rakibin golü ofsayt sayıldı, oh be!']) });
    else ev.push({ min, kind: 'kenar', me: true, text: pick(s, ['Tribünden çaycıya "abi iki çay" sesleri.', 'Hakem düdüğü yuttu, iki taraf da itiraz ediyor.', 'Kenardan bizim hoca bağırıyor: "Basın, basın!"', 'Mahalleden gelen davulcu tempoyu artırdı.']) });
  }
  L.events.push(...ev.sort((a, b) => a.min - b.min));
}

type Inc = { min: number; kind: 'sari' | 'kirmizi' | 'sakat' | 'rakip' | 'pen' | 'an'; id?: string; side?: 'hucum' | 'savunma' };
const CARD_W: Record<Pos, number> = { K: 0.3, D: 1.35, O: 1.1, F: 0.75 };
function rollIncidents(s: GameState, c: Club, L: Live, from: number, to: number): Inc[] {
  const f = (to - from) / 45, on = onPitch(c, L), out: Inc[] = [];
  if (to - from < 2) return out;
  const at = () => randInt(s, from + 1, to - 1);
  for (const x of on) if (rand(s) < 0.05 * CARD_W[x.pos] * f * (L.yellow.includes(x.id!) ? 0.6 : 1)) out.push({ min: at(), kind: 'sari', id: x.id! });
  const field = on.filter((x) => x.pos !== 'K');
  if (field.length && rand(s) < 0.014 * f) out.push({ min: at(), kind: 'kirmizi', id: pick(s, field).id! });
  if (on.length && rand(s) < 0.11 * f * (L.friendly ? 0.5 : 1)) out.push({ min: at(), kind: 'sakat', id: pick(s, on).id! });
  if ((L.oppRed ?? 0) < 2 && rand(s) < 0.025 * f) out.push({ min: at(), kind: 'rakip' });
  return out;
}

/** Yedekten bir yuvaya oyuncu sokar */
function bringOn(c: Club, L: Live, i: number, p: Player, outP?: Player) {
  const slot = L.xi[i];
  if (outP) L.out.push(outP.id);
  L.xi[i] = { id: p.id, pos: slot.pos, fresh: (L.t ?? 0) >= 45 };
  L.subs++;
  add(L, L.t ?? 0, 'degisiklik', true, outP ? `Değişiklik: ${first(outP)} çıktı, ${first(p)} girdi.` : `${first(p)} oyuna girdi.`);
}
const bestFor = (ps: Player[], pos: Pos) => [...ps].sort((a, b) => contrib(b, pos) - contrib(a, pos))[0];

/** Hocanın işi: sakatın yerine yedek, kaleci atıldıysa kaleye biri */
export function coachFix(c: Club, L: Live) {
  L.xi.forEach((x, i) => {
    if (x.id || x.red || subsLeft(L) <= 0) return;
    const p = bestFor(liveBench(c, L), x.pos);
    if (p) bringOn(c, L, i, p);
  });
  const k = L.xi.findIndex((x) => x.pos === 'K');
  if (k < 0 || L.xi[k].id) return;
  const field = onPitch(c, L).sort((a, b) => 'FOD'.indexOf(a.pos) - 'FOD'.indexOf(b.pos) || a.p.power - b.p.power);
  if (!field.length) return;
  // kaleci başka yere sokulduysa kaleye geçer
  const inside = field.find((x) => x.p.pos === 'K');
  if (inside) {
    L.xi[k] = { id: inside.id, pos: 'K', fresh: inside.fresh };
    L.xi[inside.i] = { id: null, pos: inside.pos, red: true };
    return;
  }
  const gk = liveBench(c, L).filter((p) => p.pos === 'K').sort((a, b) => b.power - a.power)[0];
  const off = field[0];
  L.xi[off.i] = { id: null, pos: off.pos, red: true };
  if (gk && subsLeft(L) > 0) bringOn(c, L, k, gk, off.p);
  else {
    L.xi[k] = { id: off.id, pos: 'K' };
    add(L, L.t ?? 0, 'degisiklik', true, `Kaleci kalmadı: ${first(off.p)} eldivenleri giydi!`);
  }
}

export function sendOff(c: Club, L: Live, id: string, ban: number) {
  const x = L.xi.find((v) => v.id === id)!;
  x.id = null; x.red = true;
  L.out.push(id);
  L.red.push({ id, ban });
}

/** Bir olayı işler; true dönerse maç karar için durur */
function applyIncident(s: GameState, c: Club, L: Live, x: Inc): boolean {
  if (x.kind === 'rakip') {
    L.oppRed = (L.oppRed ?? 0) + 1;
    add(L, x.min, 'kirmizi', false, pick(s, [`${L.opp} 10 kişi kaldı! Arkadan dalan oyuncu kırmızıyı gördü.`, `Kırmızı kart! Rakip stoper itirazı uzattı, hakem affetmedi.`]));
    return false;
  }
  if (x.kind === 'an') return startAn(s, c, L, x.min, x.side!);
  if (x.kind === 'pen') {
    const w = onPitch(c, L).filter((v) => v.pos === 'F' || v.pos === 'O');
    const pool = w.length ? w : onPitch(c, L);
    L.pen = { min: x.min, taker: first(pool[Math.floor(rand(s) * pool.length)]?.p) };
    L.penMin = undefined;
    L.phase = 'penalti';
    add(L, x.min, 'penalti', true, `PENALTI! ${L.pen.taker} topu beyaz noktaya koydu...`);
    queueLive(s, 'kulup_penalti', { taker: L.pen.taker });
    return true;
  }
  const p = byId(c, x.id);
  if (!p || !L.xi.some((v) => v.id === p.id)) return false; // bu arada oyundan çıkmış
  const n = first(p);
  let kind: 'kirmizi' | 'sakat' = 'kirmizi';
  if (x.kind === 'sari' && !L.yellow.includes(p.id)) {
    L.yellow.push(p.id);
    add(L, x.min, 'kart', true, pick(s, [`${n} sert girdi, sarı kart.`, `${n} hakeme itiraz etti, sarıyı gördü.`, `${n} formadan çekti, sarı kart. Bir daha olursa oyundan atılır.`]), n);
    return false;
  }
  if (x.kind === 'sari') {
    sendOff(c, L, p.id, 1);
    add(L, x.min, 'kirmizi', true, `İkinci sarı! ${n} kırmızı kartla oyun dışı, 10 kişi kaldık.`, n);
  } else if (x.kind === 'kirmizi') {
    sendOff(c, L, p.id, 2);
    add(L, x.min, 'kirmizi', true, `Direkt kırmızı! ${n} topsuz alanda kendini tutamadı, ${L.friendly || L.duel ? 'oyundan atıldı' : '2 maç yok'}.`, n);
  } else {
    kind = 'sakat';
    L.hurt.push(p.id);
    L.out.push(p.id);
    L.xi.find((v) => v.id === p.id)!.id = null;
    add(L, x.min, 'sakat', true, `${n} yerde kaldı, sağlıkçı içeri koştu. Devam edemiyor.`, n);
  }
  const canAct = x.min > 45 && subsLeft(L) > 0 && liveBench(c, L).length > 0;
  if (!canAct) { coachFix(c, L); return false; }
  L.olay = { kind, name: p.name, min: x.min };
  L.phase = 'olay';
  queueLive(s, 'kulup_olay', { kind, name: p.name, min: x.min });
  return true;
}

/** Maç kartı sıranın başına girer: araya başka kart girip maçı bölmesin */
export function queueLive(s: GameState, defId: string, ctx: Record<string, unknown> = {}) {
  s.eventQueue.unshift({ uid: uid(s, 'ev'), defId, ctx });
}

/** Kaldığı dakikadan yarı sonuna ya da karar anına kadar oynatır */
function run(s: GameState, c: Club, L: Live): boolean {
  const end = L.t! < 45 ? 45 : 90;
  const inc = rollIncidents(s, c, L, L.t!, end);
  if (L.penMin && L.penMin > L.t! && L.penMin < end) inc.push({ min: L.penMin, kind: 'pen' });
  for (const a of L.anlar ?? []) if (a.min > L.t! && a.min < end && a.min !== L.penMin) inc.push({ min: a.min, kind: 'an', side: a.side });
  inc.sort((a, b) => a.min - b.min);
  for (const x of inc) {
    playSpan(s, c, L, L.t!, x.min, x.min - 1);
    L.t = x.min;
    if (applyIncident(s, c, L, x)) return true;
  }
  playSpan(s, c, L, L.t!, end, end);
  L.t = end;
  return false;
}

/** Başlama düdüğü: ilk yarı oynanır, devre arası kartı açılır */
export function kickoff(s: GameState, c: Club, m: { opp: string; home: boolean; pow?: number; friendly?: LiveMatch['friendly']; cup?: LiveMatch['cup']; duel?: LiveMatch['duel'] }) {
  const L = ensureLive(c, { day: s.day, opp: m.opp, home: m.home, gf: 0, ga: 0, phase: 'ilk', events: [], t: 0, ...(m.pow ? { pow: m.pow } : {}), ...(m.friendly ? { friendly: m.friendly } : {}) });
  c.live = L;
  if (m.cup) L.cup = m.cup;
  if (m.duel) L.duel = m.duel;
  L.anlar = planAnlar(s);
  const where = m.cup ? ', ilçe stadında' : m.home ? ', bizim sahamızda' : ', deplasmanda';
  add(L, 0, 'kenar', true, `${m.duel ? 'Dostluk maçı (meydan okuma): hakem' : m.friendly ? 'Hazırlık maçı: hakem' : m.cup ? `Kupa ${['çeyrek finali', 'yarı finali', 'finali'][m.cup.round]}: hakem` : 'Hakem'} düdüğü çaldı! ${c.name} - ${m.opp}${where}.`);
  if (!run(s, c, L)) halfBreak(s, L);
}

function halfBreak(s: GameState, L: Live) {
  L.phase = 'devre';
  add(L, 45, 'devre', true, `İlk yarı bitti: ${L.gf}-${L.ga}. Soyunma odasına giriyoruz.`);
  queueLive(s, 'kulup_devre');
}

/** Durmuş maçı kaldığı yerden sürdürür: ilk yarıdaysa devre arasına, ikincideyse sona kadar */
export function resume(s: GameState, c: Club, L: Live) {
  L.olay = undefined;
  if (L.phase !== 'bitti') L.phase = (L.t ?? 0) < 45 ? 'ilk' : 'devre';
  if (run(s, c, L)) return;
  if (L.t === 45 && !L.ht) halfBreak(s, L);
  else finishLive(s, c, L);
}

/** Devre arası kararı: 2. yarıyı başlatır */
export function halftime(s: GameState, choice: 'devam' | 'hucum' | 'kapan' | 'moral') {
  const c = s.club!, L = ensureLive(c, c.live!);
  L.ht = choice;
  L.adj = choice === 'hucum' ? { att: 0.4, def: 0.35, pow: 1 } : choice === 'kapan' ? { att: -0.35, def: -0.4, pow: 1 } : choice === 'moral' ? { att: 0, def: 0, pow: 1.05 } : { att: 0, def: 0, pow: 1 };
  if (choice === 'moral') for (const p of c.players) p.mood = clamp(p.mood + 4, 10, 100);
  coachFix(c, L);
  if (L.talk) applyTalk(s, c, L);
  add(L, 46, 'kenar', true, { devam: 'İkinci yarı başladı, aynı düzen.', hucum: 'İkinci yarı: hücuma kalktık, bekler öne çıktı!', kapan: 'İkinci yarı: geriye yaslandık, skoru koruyacağız.', moral: 'Soyunma odasındaki konuşma işe yaradı, çocuklar ateşli çıktı!' }[choice]);
  L.t = 46;
  if (rand(s) < 0.22) L.penMin = randInt(s, 50, 87);
  resume(s, c, L);
}

/** Kırmızı ya da sakatlık sonrası karar: değişiklik yapılmadıysa hoca yedeği kendi sokar */
export function resumeOlay(s: GameState, choice: 'devam' | 'hucum' | 'kapan') {
  const c = s.club!, L = ensureLive(c, c.live!);
  const pow = L.adj?.pow ?? 1;
  if (choice === 'hucum') L.adj = { att: 0.4, def: 0.35, pow };
  else if (choice === 'kapan') L.adj = { att: -0.35, def: -0.4, pow };
  coachFix(c, L);
  if (choice !== 'devam') add(L, L.t!, 'kenar', true, choice === 'hucum' ? 'Hoca kolları sıvadı: "Herkes öne!"' : 'Hoca eliyle geri işareti yaptı: kalenin önünü kapatıyoruz.');
  resume(s, c, L);
}

// ── oyuncu değişikliği ──
/** out: sahadaki oyuncu id'si ya da sakatlanıp boşalan yuva için "slot:3" */
export function canSub(s: GameState, out: string, inn: string): string | null {
  const c = s.club, L = c?.live;
  if (!c || !L || (L.phase !== 'devre' && L.phase !== 'olay')) return 'Şu an değişiklik yapılamaz';
  if (subsLeft(L) <= 0) return 'Değişiklik hakkı bitti';
  if (!L.xi) return null;
  const x = out.startsWith('slot:') ? L.xi[+out.slice(5)] : L.xi.find((v) => v.id === out);
  if (!x || (out.startsWith('slot:') && x.id)) return 'Oyuncu sahada değil';
  if (x.red) return 'Atılan oyuncunun yerine kimse giremez';
  if (!liveBench(c, L).some((p) => p.id === inn)) return 'Bu yedek giremez';
  return null;
}
export function substitute(s: GameState, out: string, inn: string) {
  const c = s.club!, L = ensureLive(c, c.live!);
  const i = out.startsWith('slot:') ? +out.slice(5) : L.xi.findIndex((v) => v.id === out);
  bringOn(c, L, i, byId(c, inn)!, byId(c, L.xi[i].id));
}

/** Penaltı: yön seçilir, kaleci rastgele atlar */
export function shootPenalty(s: GameState, dir: 'sol' | 'orta' | 'sag') {
  const c = s.club!, L = ensureLive(c, c.live!);
  if (L.so) return shootoutKick(s, c, L, dir);
  const keeper = pick(s, ['sol', 'sol', 'orta', 'sag', 'sag'] as const);
  const taker = L.pen!.taker;
  const miss = dir !== 'orta' && rand(s) < 0.1;
  let text: string, goal = false;
  if (miss) text = `${taker} vurdu... direk! Top dışarı çıktı.`;
  else if (keeper === dir) text = `${taker} ${dir === 'orta' ? 'ortaya' : dir === 'sol' ? 'sola' : 'sağa'} vurdu, kaleci doğru köşede: KURTARDI!`;
  else { goal = true; text = `${taker} ${dir === 'orta' ? 'ortaya aşırttı, kaleci yere yattı' : `${dir === 'sol' ? 'sola' : 'sağa'} vurdu, kaleci ters köşe`}: GOOOL!`; }
  if (goal) L.gf += 1;
  add(L, L.pen!.min, goal ? 'gol' : 'kacti', true, text, taker);
  // eski sürümde penaltı, yarının tamamı oynandıktan sonra geliyordu
  if (L.t === undefined) {
    L.events.sort((a, b) => a.min - b.min || (a.kind === 'penalti' ? -1 : b.kind === 'penalti' ? 1 : 0));
    finishLive(s, c, L);
  } else resume(s, c, L);
  return { goal, keeper };
}

export function finishLive(s: GameState, c: Club, L: Live) {
  L.t = 90;
  if (L.cup) { finishCupMatch(s, c, L); return; }
  L.phase = 'bitti';
  add(L, 90, 'bitis', true, `Maç bitti: ${c.name} ${L.gf}-${L.ga} ${L.opp}.`);
  if (L.duel) { finishDuel(s, c, L); return; }
  if (L.friendly) { finishFriendly(s, c, L); return; }
  const f = nextMatch(c)!;
  const h = c.table.find((t) => t.name === f.home)!, a = c.table.find((t) => t.name === f.away)!;
  f.hg = L.home ? L.gf : L.ga; f.ag = L.home ? L.ga : L.gf;
  scoreRow(h, f.hg, f.ag);
  scoreRow(a, f.ag, f.hg);
  afterMyMatch(s, c, L);
  applyCards(s, c, L);
  c.week++;
  if (c.week > weeksOf(c)) endLeagueSeason(s, c);
}
export function scoreRow(t: LeagueTeam, gf: number, ga: number) {
  t.played++; t.gf += gf; t.ga += ga;
  t.pts += gf > ga ? 3 : gf === ga ? 1 : 0;
}

/** Cezalar: bu maçı kaçıranın cezası bir azalır, yeni kartlar sonraki maçtan başlar */
function applyCards(s: GameState, c: Club, L: Live) {
  for (const p of c.players) if (p.ban) p.ban = p.ban > 1 ? p.ban - 1 : undefined;
  for (const { id, ban } of L.red) {
    const p = byId(c, id);
    if (!p) continue;
    p.ban = ban;
    log(s, `${p.name} kırmızı kart cezalısı: ${ban} maç yok.`, 'warn');
  }
  for (const id of L.yellow) {
    const p = byId(c, id);
    if (!p || L.red.some((r) => r.id === id)) continue;
    p.yellow = (p.yellow ?? 0) + 1;
    if (p.yellow >= YELLOW_BAN) {
      p.yellow = 0;
      p.ban = 1;
      log(s, `${p.name} ${YELLOW_BAN}. sarısını gördü, gelecek maç cezalı.`, 'warn');
    } else if (p.yellow === YELLOW_BAN - 1) log(s, `${p.name} kart sınırında: bir sarı daha görürse bir maç yok.`, 'info');
  }
}
/** Maçta oynayanlar: ilk 11 ve sonradan girenler */
export const playedIds = (L: LiveMatch) => new Set([...(L.xi ?? []).flatMap((x) => (x.id ? [x.id] : [])), ...(L.out ?? [])]);
