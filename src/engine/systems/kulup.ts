/**
 * Kendi futbol takımın: tribün kurulunca kulüp açılır, Mahalle Ligi'nden başlanır.
 * Lig 8 takım, tek devre (7 hafta); maçlar çarşamba ve pazar 15:00'te. İlk iki üst lige çıkar.
 * Kadro, maaş, moral, sakatlık, transfer pazarı ve taktik var.
 */
import { money } from '../format';
import { addCash, adjTrust, clamp, log, queueEvent, uid, weekday } from '../helpers';
import { pick, rand, randInt, randRange } from '../rng';
import type { Club, ClubKit, ClubMatch, Formation, GameState, LeagueTeam, LiveEvent, Player } from '../types';
import { lv } from './tesis';
import { ek } from '../tr';

export const TIERS = ['Mahalle Ligi', 'İlçe Ligi', 'Amatör Süper Lig', 'Bölgesel Amatör Lig', '3. Lig'];
export const FOUND_COST = 60000;
/** Tribünsüz erken kuruluş: amatör tescil ucuz, ama kadro zayıf ve seyirci az */
export const CLUB_EARLY_DAY = 8;
export const CLUB_EARLY_TRUST = 40;
export const FOUND_COST_EARLY = 20000;
export const NO_TRIBUN_FANS = 0.5;
const hasTribun = (s: GameState) => lv(s, 'tribun') >= 1;
/** Tribün lideri */
export const LIDER_HIRE = 5000;
export const LIDER_WAGE = 350;
export const LIDER_FANS = 1.3;
export const LIDER_HOME = 0.12;
const LIDER_NAMES = ['Kara Murat', 'Davulcu Cemil', 'Megafon Sinan', 'Çılgın Hakan', 'Bayraktar Erdal', 'Sesi Kısık Ufuk'];
/** Taşkınlık ihtimali: sinir (heat) arttıkça, yenilgide daha çok */
export const liderRisk = (heat: number, lost: boolean) => Math.min(0.5, 0.06 + heat * 0.004 + (lost ? 0.1 : 0));
export function canHireLider(s: GameState): string | null {
  const c = s.club;
  if (!c) return 'Önce kulüp kur';
  if (c.lider) return 'Zaten bir tribün lideri var';
  if (s.cash < LIDER_HIRE) return 'Kasada yeterli para yok';
  return null;
}
export function hireLider(s: GameState) {
  const c = s.club!;
  addCash(s, -LIDER_HIRE, 'kulup', 'Tribün lideri: davul, bayrak, megafon');
  c.lider = { name: LIDER_NAMES[(s.day + c.name.length) % LIDER_NAMES.length], heat: 20, since: s.day };
  log(s, `${c.lider.name} tribünün başına geçti. "Bu tribün artık susmaz abi!"`, 'good');
}
export function fireLider(s: GameState) {
  const c = s.club;
  if (!c?.lider) return;
  log(s, `${c.lider.name} ile yollar ayrıldı. Tribün sessizleşti.`, 'warn');
  c.lider = undefined;
}
/** Sakinleştir: sinir düşer, biraz para */
export const CALM_COST = 1500;
export function calmLider(s: GameState) {
  const c = s.club;
  if (!c?.lider || s.cash < CALM_COST) return;
  addCash(s, -CALM_COST, 'kulup', `${c.lider.name} ile çay, tatlı, nasihat`);
  c.lider.heat = Math.max(0, c.lider.heat - 30);
  log(s, `${c.lider.name} ile oturup konuştun. "Tamam abi, olay çıkarmayız."`, 'info');
}

// ── kimlik, diziliş, numara ──
export const FORMATIONS: Record<Formation, { need: Record<Player['pos'], number>; att: number; def: number; text: string }> = {
  '4-4-2': { need: { K: 1, D: 4, O: 4, F: 2 }, att: 0, def: 0, text: 'Dengeli, klasik.' },
  '4-3-3': { need: { K: 1, D: 4, O: 3, F: 3 }, att: 0.15, def: 0.1, text: 'Üç forvet: daha çok gol atar, daha çok yer.' },
  '3-5-2': { need: { K: 1, D: 3, O: 5, F: 2 }, att: 0.06, def: 0.06, text: 'Orta saha kalabalık, kanatlar açık.' },
  '4-5-1': { need: { K: 1, D: 4, O: 5, F: 1 }, att: -0.1, def: -0.12, text: 'Tek forvet: az gol, az risk.' },
  '5-3-2': { need: { K: 1, D: 5, O: 3, F: 2 }, att: -0.15, def: -0.22, text: 'Beşli savunma: otobüsü çek.' },
};
export const FORMATION_KEYS = Object.keys(FORMATIONS) as Formation[];
export const CAPTAIN_BONUS = 0.6;
export const DEFAULT_KIT: ClubKit = { c2: '#1d2420', pattern: 'duz', crest: 'kalkan', symbol: 'harf' };
export const kitOf = (c: Club): ClubKit => ({ ...DEFAULT_KIT, ...(c.kit ?? {}) });
export const KIT_COLORS = ['#f3c94b', '#e8473c', '#3f8fe8', '#f4f4f4', '#1d2420', '#2fa85a', '#1f3a78', '#7d1f33', '#f08a3c', '#8a5cf0', '#22b8b0', '#ec6fa8', '#6b7570', '#c9a227'];

/** Hücum / orta saha / savunma ortalamaları (ilk 11) */
export function lineRatings(c: Club) {
  const xi = lineup(c);
  const avg = (ps: Player[]) => (ps.length ? Math.round(ps.reduce((a, p) => a + p.power, 0) / ps.length) : 0);
  return { hucum: avg(xi.filter((p) => p.pos === 'F')), orta: avg(xi.filter((p) => p.pos === 'O')), savunma: avg(xi.filter((p) => p.pos === 'D' || p.pos === 'K')) };
}

/** Numarası olmayanlara boş numara ver (kaleciye 1) */
export function ensureNumbers(c: Club) {
  const used = new Set(c.players.map((p) => p.no).filter((n): n is number => !!n));
  const pref: Record<Player['pos'], number[]> = { K: [1, 12, 23, 35], D: [2, 3, 4, 5, 6, 13, 15, 22], O: [8, 6, 10, 7, 14, 16, 18, 20], F: [9, 11, 7, 17, 19, 21] };
  for (const p of c.players) {
    if (p.no) continue;
    let n = pref[p.pos].find((x) => !used.has(x));
    if (!n) for (n = 24; used.has(n); n++);
    p.no = n;
    used.add(n);
  }
}

export function renameClub(s: GameState, name: string) {
  const c = s.club;
  const n = name.replace(/\s+/g, ' ').trim().slice(0, 24);
  if (!c || n.length < 2) return;
  const old = c.name;
  for (const t of c.table) if (t.name === old) t.name = n;
  for (const f of c.fixtures) { if (f.home === old) f.home = n; if (f.away === old) f.away = n; }
  c.name = n;
}
export function setKit(s: GameState, k: Partial<ClubKit>) {
  if (s.club) s.club.kit = { ...kitOf(s.club), ...k };
}
export function editPlayer(s: GameState, id: string, name?: string, no?: number) {
  const p = s.club?.players.find((x) => x.id === id);
  if (!p) return;
  if (name !== undefined) {
    const n = name.replace(/\s+/g, ' ').trim().slice(0, 22);
    if (n.length >= 2) p.name = n;
  }
  if (no !== undefined && no >= 1 && no <= 99) {
    const other = s.club!.players.find((x) => x.no === no && x.id !== id);
    if (other) other.no = p.no; // numaralar yer değiştirir
    p.no = no;
  }
}
export function setCaptain(s: GameState, id: string) {
  const c = s.club;
  const p = c?.players.find((x) => x.id === id);
  if (!c || !p || p.loanUntil) return;
  c.captain = id;
  p.mood = clamp(p.mood + 10, 10, 100);
  log(s, `${p.name} kaptanlık bandını taktı.`, 'good');
}

/** Gözlemci: pazarı hemen yeniler */
export const scoutCost = (c: Club) => 1000 + c.tier * 1000;
export const marketRefreshIn = (s: GameState, c: Club) => Math.max(0, 3 - (s.day - c.marketDay));

export const foundCost = (s: GameState) => (hasTribun(s) ? FOUND_COST : FOUND_COST_EARLY);
export const SQUAD_MAX = 18;
export const SQUAD_MIN = 11;
export const MATCH_DAYS = [2, 6]; // çarşamba, pazar
export const MATCH_HOUR = 15;
export const COLORS = ['#f3c94b', '#ff6355', '#5fb3ff', '#44d27a', '#b18cff', '#f4f4f4'];

const FIRST = ['Ahmet', 'Mehmet', 'Can', 'Burak', 'Emre', 'Oğuz', 'Kaan', 'Yusuf', 'Efe', 'Arda', 'Mert', 'Kerem', 'Umut', 'Deniz', 'Baran', 'Eren', 'Furkan', 'Halil', 'İsmail', 'Recep', 'Sami', 'Tuna', 'Volkan', 'Yiğit', 'Cenk', 'Doruk', 'Ferdi', 'Gökay', 'Hasan', 'Onur'];
const LAST = ['Yılmaz', 'Kaya', 'Demir', 'Şahin', 'Çelik', 'Aydın', 'Öztürk', 'Arslan', 'Doğan', 'Kılıç', 'Aslan', 'Çetin', 'Kara', 'Koç', 'Kurt', 'Özdemir', 'Polat', 'Tekin', 'Uçar', 'Erdem'];
const RIVAL_A = ['Yeşilova', 'Gültepe', 'Karşıyaka', 'Esentepe', 'Bahçelievler', 'Tepebaşı', 'Ulus', 'Çamlık', 'Kocatepe', 'Fevzipaşa', 'Hürriyet', 'Kurtuluş', 'Barbaros', 'Cumhuriyet', 'Akdeniz', 'Sakarya'];
const RIVAL_B = ['Spor', 'Gençlik', 'FK', 'Belediyespor', 'Gücü', 'İdman Yurdu', 'SK'];

export const tierBase = (tier: number) => 38 + (tier - 1) * 9;
export const club = (s: GameState) => s.club;

function mkPlayer(s: GameState, tier: number, pos: Player['pos'], boost = 0): Player {
  const power = Math.round(clamp(tierBase(tier) + randRange(s, -9, 8) + boost, 20, 95));
  return {
    id: uid(s, 'pl'),
    name: `${pick(s, FIRST)} ${pick(s, LAST)}`,
    pos,
    age: randInt(s, 18, 33),
    power,
    wage: Math.round((60 + power * power * 0.12) / 10) * 10,
    mood: 70,
    injured: 0,
  };
}
export const transferFee = (p: Player) => Math.round((p.power * p.power * 9 * (p.age < 24 ? 1.3 : p.age > 30 ? 0.7 : 1)) / 500) * 500;

function rivals(s: GameState, tier: number, myName: string): LeagueTeam[] {
  const used = new Set<string>([myName.split(' ')[0]]);
  const out: LeagueTeam[] = [];
  while (out.length < 7) {
    const first = pick(s, RIVAL_A);
    if (used.has(first)) continue;
    used.add(first);
    const n = `${first} ${pick(s, RIVAL_B)}`;
    out.push({ name: n, power: Math.round(tierBase(tier) + randRange(s, -6, 7)), pts: 0, gf: 0, ga: 0, played: 0 });
  }
  return out;
}

/** Tek devre fikstür (çember yöntemi) */
function fixtures(names: string[]): ClubMatch[] {
  const t = [...names];
  const out: ClubMatch[] = [];
  for (let w = 0; w < t.length - 1; w++) {
    for (let i = 0; i < t.length / 2; i++) {
      const a = t[i], b = t[t.length - 1 - i];
      out.push(w % 2 ? { week: w + 1, home: b, away: a } : { week: w + 1, home: a, away: b });
    }
    t.splice(1, 0, t.pop()!);
  }
  return out;
}

function newLeague(s: GameState, c: Club) {
  const me: LeagueTeam = { name: c.name, power: 0, pts: 0, gf: 0, ga: 0, played: 0, me: true };
  c.table = [me, ...rivals(s, c.tier, c.name)];
  c.fixtures = fixtures(c.table.map((t) => t.name));
  c.week = 1;
  c.sponsor = 400 + c.tier * c.tier * 350;
}

export function clubLocked(s: GameState): string | null {
  if (hasTribun(s)) return null;
  if (s.day < CLUB_EARLY_DAY) return `${CLUB_EARLY_DAY}. günden itibaren (ya da tribün kur)`;
  if (s.trust < CLUB_EARLY_TRUST) return `Esnaf güveni ${CLUB_EARLY_TRUST} olmalı`;
  return null;
}
export function canFound(s: GameState): string | null {
  if (s.club) return 'Kulübün var';
  const l = clubLocked(s);
  if (l) return l;
  if (s.cash < foundCost(s)) return 'Kasada yeterli para yok';
  return null;
}
export function foundClub(s: GameState, name: string, color: string) {
  const early = !hasTribun(s);
  addCash(s, -foundCost(s), 'kulup', early ? 'Kulüp kuruluşu: amatör tescil' : 'Kulüp kuruluşu, federasyon tescili');
  // erken kurulan kulüp mahalle çocuklarıyla başlar: az ve zayıf oyuncu
  const posPlan: Player['pos'][] = early
    ? ['K', 'D', 'D', 'D', 'D', 'O', 'O', 'O', 'O', 'F', 'F', 'F']
    : ['K', 'K', 'D', 'D', 'D', 'D', 'D', 'O', 'O', 'O', 'O', 'F', 'F', 'F'];
  const c: Club = {
    name: name.trim().slice(0, 24) || 'Esnafspor',
    color,
    founded: s.day,
    tier: 1,
    week: 1,
    players: posPlan.map((p) => mkPlayer(s, 1, p, early ? -8 : -3)),
    market: [],
    marketDay: 0,
    table: [],
    fixtures: [],
    tactic: 'dengeli',
    sponsor: 0,
    history: [],
    formation: '4-4-2',
  };
  ensureNumbers(c);
  newLeague(s, c);
  s.club = c;
  refreshMarket(s);
  adjTrust(s, 4);
  log(s, `${c.name} kuruldu! ${TIERS[0]}'nde ilk maç yakında.`, 'good');
}

export function refreshMarket(s: GameState) {
  const c = s.club!;
  const pos: Player['pos'][] = ['K', 'D', 'D', 'O', 'O', 'F', 'F'];
  c.market = Array.from({ length: 7 }, (_, i) => mkPlayer(s, c.tier, pos[(i + c.week) % pos.length], randRange(s, 0, 8)));
  c.neg = undefined;
  // iki kiralık: üst ligden güçlü oyuncu, 14 günlüğüne ucuza
  for (let i = 0; i < 2; i++) {
    const p = mkPlayer(s, Math.min(TIERS.length, c.tier + 1), pos[(i * 3 + c.week + 1) % pos.length], randRange(s, 0, 4));
    p.loanFee = Math.round((transferFee(p) * 0.12) / 500) * 500;
    c.market.push(p);
  }
  c.marketDay = s.day;
}

// ── kadro gücü ──
export function lineup(c: Club): Player[] {
  const fit = c.players.filter((p) => p.injured <= 0).sort((a, b) => b.power - a.power);
  const need: Record<Player['pos'], number> = { ...FORMATIONS[c.formation ?? '4-4-2'].need };
  const xi: Player[] = [];
  for (const pos of ['K', 'D', 'O', 'F'] as const) {
    for (const p of fit) if (p.pos === pos && need[pos] > 0 && !xi.includes(p)) { xi.push(p); need[pos]--; }
  }
  for (const p of fit) if (xi.length < 11 && !xi.includes(p)) xi.push(p);
  return xi;
}
export function teamPower(s: GameState, c: Club) {
  const xi = lineup(c);
  if (!xi.length) return 10;
  const avg = xi.reduce((a, p) => a + p.power * (0.85 + p.mood / 650), 0) / 11; // eksik oyuncu gücü düşürür
  const capt = c.captain && xi.some((p) => p.id === c.captain) ? CAPTAIN_BONUS : 0;
  return avg * (xi.length < 11 ? 0.85 : 1) + lv(s, 'fizyo') * 0.6 + capt;
}

function goals(s: GameState, lambda: number) {
  // Poisson
  const L = Math.exp(-Math.max(0.1, lambda));
  let k = 0, p = 1;
  do { k++; p *= rand(s); } while (p > L && k < 9);
  return k - 1;
}

function play(s: GameState, home: LeagueTeam, away: LeagueTeam, hp: number, ap: number, tactic?: { me: 'home' | 'away'; t: Club['tactic'] }) {
  let lh = 1.35 * Math.pow(hp / ap, 1.6) + 0.15;
  let la = 1.15 * Math.pow(ap / hp, 1.6);
  if (tactic) {
    const [att, def] = tactic.t === 'hucum' ? [0.35, 0.3] : tactic.t === 'savunma' ? [-0.3, -0.35] : [0, 0];
    if (tactic.me === 'home') { lh += att; la += def; } else { la += att; lh += def; }
  }
  const hg = goals(s, lh), ag = goals(s, la);
  for (const [t, f, a] of [[home, hg, ag], [away, ag, hg]] as const) {
    t.played++; t.gf += f; t.ga += a;
    t.pts += f > a ? 3 : f === a ? 1 : 0;
  }
  return [hg, ag] as const;
}

export const sortedTable = (c: Club) => [...c.table].sort((a, b) => b.pts - a.pts || b.gf - b.ga - (a.gf - a.ga) || b.gf - a.gf);
export const nextMatch = (c: Club) => c.fixtures.find((f) => f.week === c.week && (f.home === c.name || f.away === c.name));
export const isMatchDay = (s: GameState) => !!s.club && MATCH_DAYS.includes(weekday(s.day)) && !!nextMatch(s.club);

/** Saatlik: maç günü 15:00'te başlama düdüğü. Diğer maçlar anında biter, bizimki canlı oynanır. */
export function clubHourly(s: GameState, H: number) {
  const c = s.club;
  if (!c || H !== MATCH_HOUR || !isMatchDay(s) || c.live?.day === s.day) return;
  const week = c.fixtures.filter((f) => f.week === c.week);
  for (const f of week) {
    const h = c.table.find((t) => t.name === f.home)!, a = c.table.find((t) => t.name === f.away)!;
    if (h.me || a.me) continue;
    const [hg, ag] = play(s, h, a, h.power, a.power);
    f.hg = hg; f.ag = ag;
  }
  kickoff(s, c);
}

// ── canlı maç ──
const pickName = (s: GameState, xs: Player[], pos?: Player['pos'][]) => {
  const pool = pos ? xs.filter((p) => pos.includes(p.pos)) : xs;
  const w = pool.length ? pool : xs;
  return w[Math.floor(rand(s) * w.length)]?.name.split(' ')[0] ?? 'Bizimki';
};
const OPP_NAMES = ['onların forveti', 'rakibin 10 numarası', 'rakip kaptan', 'onların sağ açığı', 'rakibin golcüsü'];

function lambdas(s: GameState, c: Club, home: boolean, opp: LeagueTeam, adj = { att: 0, def: 0, pow: 1 }) {
  const me = teamPower(s, c) * adj.pow;
  let lf = (home ? 1.35 : 1.15) * Math.pow(me / opp.power, 1.6) + (home ? 0.15 + (c.lider ? LIDER_HOME : 0) : 0);
  let la = (home ? 1.15 : 1.35) * Math.pow(opp.power / me, 1.6) + (home ? 0 : 0.15);
  const [att, def] = c.tactic === 'hucum' ? [0.35, 0.3] : c.tactic === 'savunma' ? [-0.3, -0.35] : [0, 0];
  const F = FORMATIONS[c.formation ?? '4-4-2'];
  lf += att + adj.att + F.att; la += def + adj.def + F.def;
  return [Math.max(0.1, lf), Math.max(0.1, la)] as const;
}

/** Bir yarıyı dakika dakika üretir */
function simHalf(s: GameState, c: Club, from: number, to: number, lf: number, la: number, skipPenalty = false) {
  const xi = lineup(c);
  const ev: LiveEvent[] = [];
  const gf = goals(s, lf / 2), ga = goals(s, la / 2);
  const mins = (n: number) => Array.from({ length: n }, () => randInt(s, from + 1, to));
  for (const m of mins(gf)) {
    const who = pickName(s, xi, ['F', 'O']);
    ev.push({ min: m, kind: 'gol', me: true, text: pick(s, [`GOOOL! ${who} köşeye bıraktı!`, `${who} kafayla vurdu, top ağlarda!`, `${who} ceza sahası dışından füze gibi! GOL!`, `Karambol, son dokunuş ${who}: GOL!`]) });
  }
  for (const m of mins(ga)) {
    ev.push({ min: m, kind: 'gol', me: false, text: pick(s, [`Gol yedik. ${pick(s, OPP_NAMES)} boş kaldı.`, `Savunma uyudu, ${pick(s, OPP_NAMES)} affetmedi.`, `Kalecimiz topu elinden kaçırdı, gol.`]) });
  }
  const filler = randInt(s, 2, 4);
  const kinds = ['kacti', 'kurtaris', 'kart', 'kenar', 'kacti_opp'];
  const start = randInt(s, 0, kinds.length - 1);
  mins(filler).forEach((m, i) => {
    const k = kinds[(start + i) % kinds.length];
    if (k === 'kacti') ev.push({ min: m, kind: 'kacti', me: true, text: pick(s, [`${pickName(s, xi, ['F'])} kaleciyle karşı karşıya, dışarı! Tribün ellerini başına koydu.`, `${pickName(s, xi, ['O'])} uzaktan denedi, top üst direği yaladı.`, `${pickName(s, xi, ['F'])} boş kaleye vuramadı, inanılır gibi değil!`]) });
    else if (k === 'kurtaris') ev.push({ min: m, kind: 'kurtaris', me: true, text: pick(s, [`${pickName(s, xi, ['K'])} uçtu, gol çizgisinden çıkardı!`, `${pickName(s, xi, ['K'])} birebirde kapattı, tribün ayakta.`]) });
    else if (k === 'kart') ev.push({ min: m, kind: 'kart', me: true, text: pick(s, [`${pickName(s, xi, ['D', 'O'])} sert girdi, sarı kart.`, `${pickName(s, xi, ['D'])} hakeme itiraz etti, sarıyı gördü.`]) });
    else if (k === 'kacti_opp') ev.push({ min: m, kind: 'kurtaris', me: false, text: pick(s, ['Rakip direğe nişanladı, top auta çıktı. Ucuz kurtulduk.', 'Rakibin golü ofsayt sayıldı, oh be!']) });
    else ev.push({ min: m, kind: 'kenar', me: true, text: pick(s, ['Tribünden çaycıya "abi iki çay" sesleri.', 'Hakem düdüğü yuttu, iki taraf da itiraz ediyor.', 'Kenardan bizim hoca bağırıyor: "Basın, basın!"', 'Mahalleden gelen davulcu tempoyu artırdı.']) });
  });
  let pen: { min: number; taker: string } | undefined;
  if (!skipPenalty && rand(s) < 0.22) {
    pen = { min: randInt(s, from + 5, to - 3), taker: pickName(s, xi, ['F', 'O']) };
  }
  ev.sort((a, b) => a.min - b.min);
  return { ev, gf, ga, pen };
}

function kickoff(s: GameState, c: Club) {
  const f = nextMatch(c)!;
  const home = f.home === c.name;
  const opp = c.table.find((t) => t.name === (home ? f.away : f.home))!;
  const [lf, la] = lambdas(s, c, home, opp);
  const h1 = simHalf(s, c, 0, 45, lf, la, true);
  c.live = {
    day: s.day, opp: opp.name, home, gf: h1.gf, ga: h1.ga, phase: 'devre',
    events: [{ min: 0, kind: 'kenar', me: true, text: `Hakem düdüğü çaldı! ${c.name} - ${opp.name}${home ? ', bizim sahamızda' : ', deplasmanda'}.` }, ...h1.ev,
      { min: 45, kind: 'devre', me: true, text: `İlk yarı bitti: ${h1.gf}-${h1.ga}. Soyunma odasına giriyoruz.` }],
  };
  queueEvent(s, 'kulup_devre', {});
}

/** Devre arası kararı: 2. yarıyı oynatır, penaltı çıkarsa kart açar */
export function halftime(s: GameState, choice: 'devam' | 'hucum' | 'kapan' | 'moral') {
  const c = s.club!, L = c.live!;
  L.ht = choice;
  const opp = c.table.find((t) => t.name === L.opp)!;
  const adj = choice === 'hucum' ? { att: 0.4, def: 0.35, pow: 1 } : choice === 'kapan' ? { att: -0.35, def: -0.4, pow: 1 } : choice === 'moral' ? { att: 0, def: 0, pow: 1.05 } : { att: 0, def: 0, pow: 1 };
  if (choice === 'moral') for (const p of c.players) p.mood = clamp(p.mood + 4, 10, 100);
  const [lf, la] = lambdas(s, c, L.home, opp, adj);
  const h2 = simHalf(s, c, 45, 90, lf, la);
  L.events.push({ min: 46, kind: 'kenar', me: true, text: { devam: 'İkinci yarı başladı, aynı düzen.', hucum: 'İkinci yarı: hücuma kalktık, bekler öne çıktı!', kapan: 'İkinci yarı: geriye yaslandık, skoru koruyacağız.', moral: 'Soyunma odasındaki konuşma işe yaradı, çocuklar ateşli çıktı!' }[choice] });
  L.gf += h2.gf; L.ga += h2.ga;
  L.events.push(...h2.ev);
  if (h2.pen) {
    L.pen = h2.pen;
    L.phase = 'penalti';
    L.events.push({ min: h2.pen.min, kind: 'penalti', me: true, text: `PENALTI! ${h2.pen.taker} topu beyaz noktaya koydu...` });
    L.events.sort((a, b) => a.min - b.min);
    queueEvent(s, 'kulup_penalti', { taker: h2.pen.taker });
    return;
  }
  finishLive(s, c);
}

/** Penaltı: yön seçilir, kaleci rastgele atlar */
export function shootPenalty(s: GameState, dir: 'sol' | 'orta' | 'sag') {
  const c = s.club!, L = c.live!;
  const keeper = pick(s, ['sol', 'sol', 'orta', 'sag', 'sag'] as const);
  const taker = L.pen!.taker;
  const miss = dir !== 'orta' && rand(s) < 0.1;
  let text: string, goal = false;
  if (miss) text = `${taker} vurdu... direk! Top dışarı çıktı.`;
  else if (keeper === dir) text = `${taker} ${dir === 'orta' ? 'ortaya' : dir === 'sol' ? 'sola' : 'sağa'} vurdu, kaleci doğru köşede: KURTARDI!`;
  else { goal = true; text = `${taker} ${dir === 'orta' ? 'ortaya aşırttı, kaleci yere yattı' : `${dir === 'sol' ? 'sola' : 'sağa'} vurdu, kaleci ters köşe`}: GOOOL!`; }
  if (goal) L.gf += 1;
  L.events.push({ min: L.pen!.min, kind: goal ? 'gol' : 'kacti', me: true, text });
  L.events.sort((a, b) => a.min - b.min || (a.kind === 'penalti' ? -1 : b.kind === 'penalti' ? 1 : 0));
  finishLive(s, c);
  return { goal, keeper };
}

function finishLive(s: GameState, c: Club) {
  const L = c.live!;
  L.phase = 'bitti';
  L.events.push({ min: 90, kind: 'bitis', me: true, text: `Maç bitti: ${c.name} ${L.gf}-${L.ga} ${L.opp}.` });
  const f = nextMatch(c)!;
  const h = c.table.find((t) => t.name === f.home)!, a = c.table.find((t) => t.name === f.away)!;
  f.hg = L.home ? L.gf : L.ga; f.ag = L.home ? L.ga : L.gf;
  for (const [t, gf, ga] of [[h, f.hg, f.ag], [a, f.ag, f.hg]] as const) {
    t.played++; t.gf += gf; t.ga += ga;
    t.pts += gf > ga ? 3 : gf === ga ? 1 : 0;
  }
  afterMyMatch(s, c, f, L.home, L.events.filter((e) => e.kind === 'gol' && e.me).map((e) => e.text));
  c.week++;
  if (c.week > 7) endLeagueSeason(s, c);
}

function afterMyMatch(s: GameState, c: Club, f: ClubMatch, home: boolean, goalTexts?: string[]) {
  const gf = home ? f.hg! : f.ag!, ga = home ? f.ag! : f.hg!;
  const opp = home ? f.away : f.home;
  const xi = lineup(c);
  const firstNames = xi.map((p) => p.name.split(' ')[0]);
  const scorers = goalTexts ? goalTexts.map((g) => firstNames.find((n) => g.includes(n)) ?? '?') : Array.from({ length: gf }, () => pickName(s, xi, ['F', 'O']));
  c.lastResult = { opp, gf, ga, week: c.week, goals: scorers };
  const d = gf > ga ? 6 : gf === ga ? 0 : -6;
  for (const p of c.players) p.mood = clamp(p.mood + d + (xi.includes(p) ? 2 : -3), 10, 100);
  // sakatlık
  if (rand(s) < 0.22) {
    const p = xi[Math.floor(rand(s) * xi.length)];
    if (p) { p.injured = Math.max(1, Math.round(randInt(s, 3, 10) * (1 - lv(s, 'fizyo') * 0.22))); log(s, `${p.name} sakatlandı, ${p.injured} gün yok.`, 'warn'); }
  }
  if (home) {
    const fans = Math.round((60 + c.tier * 70) * (hasTribun(s) ? 1 + lv(s, 'tribun') * 0.5 : NO_TRIBUN_FANS) * (gf >= ga ? 1.1 : 0.9) * (c.lider ? LIDER_FANS : 1));
    const ticket = 40 + c.tier * 25;
    addCash(s, fans * ticket, 'kulup', `${c.name} maç bileti (${fans} seyirci)`);
    addCash(s, Math.round(fans * 22), 'kantin', 'Kulüp maçı kantin');
    if (c.lider) {
      const L = c.lider;
      if (rand(s) < liderRisk(L.heat, gf < ga)) {
        const fine = (1500 + c.tier * 1000) * (L.heat > 60 ? 2 : 1);
        addCash(s, -fine, 'ceza', `Federasyon cezası: tribün olayları`);
        adjTrust(s, -2);
        L.heat = Math.max(0, L.heat - 25);
        log(s, `Taşkınlık! ${L.name} ve tribün hakemi protesto etti, sahaya meşale atıldı. Ceza ${money(fine)}, mahallede laf oldu.`, 'bad');
      } else L.heat = Math.min(100, L.heat + (gf < ga ? 12 : gf === ga ? 6 : 2));
    }
  }
  const res = gf > ga ? 'kazandı' : gf === ga ? 'berabere kaldı' : 'kaybetti';
  log(s, `${c.name} ${gf}-${ga} ${opp} karşısında ${res}.${scorers.length ? ` Goller: ${scorers.join(', ')}.` : ''}`, gf > ga ? 'good' : gf === ga ? 'info' : 'bad');
}

function endLeagueSeason(s: GameState, c: Club) {
  const tab = sortedTable(c);
  const pos = tab.findIndex((t) => t.me) + 1;
  c.history.push({ season: c.history.length + 1, tier: c.tier, pos });
  const prize = Math.round((8 - pos) * 2500 * c.tier);
  if (prize > 0) addCash(s, prize, 'kulup', `${TIERS[c.tier - 1]} sezon sonu ödülü (${pos}.)`);
  if (pos <= 2 && c.tier < TIERS.length) {
    c.tier++;
    adjTrust(s, 5);
    log(s, `${c.name} ${pos}. bitirdi ve ${TIERS[c.tier - 1]}'ne yükseldi!`, 'good');
  } else if (pos >= 8 && c.tier > 1) {
    c.tier--;
    log(s, `${c.name} son sırada bitirdi, ${TIERS[c.tier - 1]}'ne düştü.`, 'bad');
  } else log(s, `${c.name} ligi ${pos}. sırada bitirdi.`, pos <= 4 ? 'good' : 'info');
  newLeague(s, c);
  refreshMarket(s);
}

/** Gün sonu: maaş, sponsor, sakatlık iyileşmesi, pazar yenilenmesi */
export function clubDailyClose(s: GameState) {
  const c = s.club;
  if (!c) return;
  const wages = c.players.reduce((a, p) => a + p.wage, 0);
  addCash(s, -wages, 'kulup', `${c.name} oyuncu maaşları`);
  addCash(s, c.sponsor, 'kulup', `${c.name} forma sponsoru`);
  if (c.lider) addCash(s, -LIDER_WAGE, 'kulup', `${c.lider.name} harçlığı`);
  for (const p of c.players) {
    if (p.injured > 0) p.injured--;
    p.mood = clamp(p.mood + (p.mood < 60 ? 1 : -0.5), 10, 100);
  }
  // kiralıklar döner
  const back = c.players.filter((p) => p.loanUntil && p.loanUntil <= s.day);
  if (back.length) {
    c.players = c.players.filter((p) => !back.includes(p));
    log(s, `Kiralık süresi doldu: ${back.map((p) => p.name).join(', ')} kulübüne döndü.`, 'info');
  }
  // transfer listesindekilere teklif
  const listed = c.players.filter((p) => p.listed);
  if (listed.length && c.players.length > SQUAD_MIN && rand(s) < 0.35 + listed.length * 0.1) {
    const p = pick(s, listed);
    queueEvent(s, 'kulup_teklif', { id: p.id, name: p.name, fee: Math.round((transferFee(p) * randRange(s, 0.75, 1.15)) / 500) * 500, club: `${pick(s, RIVAL_A)} ${pick(s, RIVAL_B)}` });
  }
  if (s.day - c.marketDay >= 3) refreshMarket(s);
}

// ── transfer ──
export function canBuy(s: GameState, id: string): string | null {
  const c = s.club;
  const p = c?.market.find((x) => x.id === id);
  if (!c || !p) return 'Oyuncu yok';
  if (c.players.length >= SQUAD_MAX) return `Kadro dolu (${SQUAD_MAX})`;
  if (s.cash < (p.loanFee ?? transferFee(p))) return 'Kasada yeterli para yok';
  return null;
}
export const LOAN_DAYS = 14;
/** haggle: pazarlık ederse %50 şansla %20 indirim, olmazsa oyuncu başka kulübe gider */
export function buyPlayer(s: GameState, id: string, haggle: boolean) {
  const c = s.club!;
  const p = c.market.find((x) => x.id === id)!;
  c.market = c.market.filter((x) => x.id !== id);
  let fee = p.loanFee ?? transferFee(p);
  if (p.loanFee) {
    addCash(s, -fee, 'kulup', `Kiralık: ${p.name} (${LOAN_DAYS} gün)`);
    p.loanUntil = s.day + LOAN_DAYS;
    delete p.loanFee;
    p.mood = 75;
    c.players.push(p);
    ensureNumbers(c);
    log(s, `${p.name} (${p.pos}, güç ${p.power}) ${LOAN_DAYS} günlüğüne kiralandı. Maaşı senden.`, 'good');
    return;
  }
  if (haggle) {
    if (rand(s) < 0.5) fee = Math.round((fee * 0.8) / 500) * 500;
    else { log(s, `${p.name} pazarlığı beğenmedi, başka kulübe imza attı.`, 'warn'); return; }
  }
  addCash(s, -fee, 'kulup', `Transfer: ${p.name}`);
  p.mood = 80;
  c.players.push(p);
  ensureNumbers(c);
  log(s, `${p.name} (${p.pos}, güç ${p.power}) ${money(fee)} bonservisle ${ek(c.name, 'e')} imza attı.`, 'good');
}
/** Satışta alınan bonservis: piyasa değerinin %75'i */
export const sellFee = (p: Player) => Math.round((transferFee(p) * 0.75) / 500) * 500;
export function canSell(s: GameState, id: string): string | null {
  const c = s.club;
  if (!c || !c.players.some((p) => p.id === id)) return 'Oyuncu yok';
  if (c.players.find((p) => p.id === id)?.loanUntil) return 'Kiralık oyuncu satılamaz';
  if (c.players.length <= SQUAD_MIN) return `Kadroda en az ${SQUAD_MIN} kişi kalmalı`;
  return null;
}
/** Transfer listesine koy/çıkar: listedeki oyuncuya birkaç gün içinde piyasadan teklif gelir */
export function toggleList(s: GameState, id: string) {
  const p = s.club?.players.find((x) => x.id === id);
  if (!p || p.loanUntil) return;
  p.listed = !p.listed;
  if (p.listed) p.mood = clamp(p.mood - 8, 10, 100);
  log(s, p.listed ? `${p.name} transfer listesine kondu.` : `${p.name} listeden çıkarıldı.`, 'info');
}
/** Gelen teklifi kabul et */
export function acceptOffer(s: GameState, id: string, fee: number) {
  const c = s.club;
  const p = c?.players.find((x) => x.id === id);
  if (!c || !p) return;
  c.players = c.players.filter((x) => x.id !== id);
  if (c.captain === id) c.captain = undefined;
  addCash(s, fee, 'kulup', `Satış: ${p.name}`);
  log(s, `${p.name} ${money(fee)} bonservisle satıldı.`, 'good');
}
export function sellPlayer(s: GameState, id: string) {
  const c = s.club!;
  const p = c.players.find((x) => x.id === id)!;
  const fee = sellFee(p);
  c.players = c.players.filter((x) => x.id !== id);
  if (c.captain === id) c.captain = undefined;
  addCash(s, fee, 'kulup', `Satış: ${p.name}`);
  log(s, `${p.name} ${money(fee)} bonservisle satıldı.`, 'info');
}
export function setTactic(s: GameState, t: Club['tactic']) {
  if (s.club) s.club.tactic = t;
}

export const clubValue = (s: GameState) => (s.club ? s.club.players.reduce((a, p) => a + (p.loanUntil ? 0 : transferFee(p) * 0.5), 0) : 0);
