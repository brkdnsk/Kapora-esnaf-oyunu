/**
 * Kendi futbol takımın: tribün kurulunca kulüp açılır, Mahalle Ligi'nden başlanır.
 * Lig 8 takım, tek devre (7 hafta); maçlar çarşamba ve pazar 15:00'te. İlk iki üst lige çıkar.
 * Kadro, maaş, moral, sakatlık, transfer pazarı ve taktik var.
 */
import { money } from '../format';
import { addCash, adjTrust, clamp, log, uid, weekday } from '../helpers';
import { pick, rand, randInt, randRange } from '../rng';
import type { Club, ClubMatch, GameState, LeagueTeam, Player } from '../types';
import { lv } from './tesis';
import { ek } from '../tr';

export const TIERS = ['Mahalle Ligi', 'İlçe Ligi', 'Amatör Süper Lig', 'Bölgesel Amatör Lig', '3. Lig'];
export const FOUND_COST = 60000;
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
  if (lv(s, 'tribun') < 1) return 'Önce tribün kur';
  return null;
}
export function canFound(s: GameState): string | null {
  if (s.club) return 'Kulübün var';
  const l = clubLocked(s);
  if (l) return l;
  if (s.cash < FOUND_COST) return 'Kasada yeterli para yok';
  return null;
}
export function foundClub(s: GameState, name: string, color: string) {
  addCash(s, -FOUND_COST, 'kulup', 'Kulüp kuruluşu, federasyon tescili');
  const posPlan: Player['pos'][] = ['K', 'K', 'D', 'D', 'D', 'D', 'D', 'O', 'O', 'O', 'O', 'F', 'F', 'F'];
  const c: Club = {
    name: name.trim().slice(0, 24) || 'Esnafspor',
    color,
    founded: s.day,
    tier: 1,
    week: 1,
    players: posPlan.map((p) => mkPlayer(s, 1, p, -3)),
    market: [],
    marketDay: 0,
    table: [],
    fixtures: [],
    tactic: 'dengeli',
    sponsor: 0,
    history: [],
  };
  newLeague(s, c);
  s.club = c;
  refreshMarket(s);
  adjTrust(s, 4);
  log(s, `${c.name} kuruldu! ${TIERS[0]}'nde ilk maç yakında.`, 'good');
}

export function refreshMarket(s: GameState) {
  const c = s.club!;
  const pos: Player['pos'][] = ['K', 'D', 'D', 'O', 'O', 'F', 'F'];
  c.market = Array.from({ length: 6 }, (_, i) => mkPlayer(s, c.tier, pos[(i + c.week) % pos.length], randRange(s, 0, 8)));
  c.marketDay = s.day;
}

// ── kadro gücü ──
export function lineup(c: Club): Player[] {
  const fit = c.players.filter((p) => p.injured <= 0).sort((a, b) => b.power - a.power);
  const need: Record<Player['pos'], number> = { K: 1, D: 4, O: 4, F: 2 };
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
  return avg * (xi.length < 11 ? 0.85 : 1) + lv(s, 'fizyo') * 0.6;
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

/** Saatlik: maç günü 15:00'te haftanın maçları oynanır */
export function clubHourly(s: GameState, H: number) {
  const c = s.club;
  if (!c || H !== MATCH_HOUR + 2 || !isMatchDay(s)) return;
  const week = c.fixtures.filter((f) => f.week === c.week);
  const myPow = teamPower(s, c);
  for (const f of week) {
    const h = c.table.find((t) => t.name === f.home)!, a = c.table.find((t) => t.name === f.away)!;
    const mine = h.me ? 'home' : a.me ? 'away' : null;
    const hp = h.me ? myPow : h.power, ap = a.me ? myPow : a.power;
    const [hg, ag] = play(s, h, a, hp, ap, mine ? { me: mine, t: c.tactic } : undefined);
    f.hg = hg; f.ag = ag;
    if (mine) afterMyMatch(s, c, f, mine === 'home');
  }
  c.week++;
  if (c.week > 7) endLeagueSeason(s, c);
}

function afterMyMatch(s: GameState, c: Club, f: ClubMatch, home: boolean) {
  const gf = home ? f.hg! : f.ag!, ga = home ? f.ag! : f.hg!;
  const opp = home ? f.away : f.home;
  const xi = lineup(c);
  const scorers = Array.from({ length: gf }, () => {
    const pool = xi.filter((p) => p.pos === 'F' || p.pos === 'O');
    const w = pool.length ? pool : xi;
    return w[Math.floor(rand(s) * w.length)]?.name.split(' ')[0] ?? '?';
  });
  c.lastResult = { opp, gf, ga, week: c.week, goals: scorers };
  const d = gf > ga ? 6 : gf === ga ? 0 : -6;
  for (const p of c.players) p.mood = clamp(p.mood + d + (xi.includes(p) ? 2 : -3), 10, 100);
  // sakatlık
  if (rand(s) < 0.22) {
    const p = xi[Math.floor(rand(s) * xi.length)];
    if (p) { p.injured = Math.max(1, Math.round(randInt(s, 3, 10) * (1 - lv(s, 'fizyo') * 0.22))); log(s, `${p.name} sakatlandı, ${p.injured} gün yok.`, 'warn'); }
  }
  if (home) {
    const fans = Math.round((60 + c.tier * 70) * (1 + lv(s, 'tribun') * 0.5) * (gf >= ga ? 1.1 : 0.9));
    const ticket = 40 + c.tier * 25;
    addCash(s, fans * ticket, 'kulup', `${c.name} maç bileti (${fans} seyirci)`);
    addCash(s, Math.round(fans * 22), 'kantin', 'Kulüp maçı kantin');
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
  for (const p of c.players) {
    if (p.injured > 0) p.injured--;
    p.mood = clamp(p.mood + (p.mood < 60 ? 1 : -0.5), 10, 100);
  }
  if (s.day - c.marketDay >= 3) refreshMarket(s);
}

// ── transfer ──
export function canBuy(s: GameState, id: string): string | null {
  const c = s.club;
  const p = c?.market.find((x) => x.id === id);
  if (!c || !p) return 'Oyuncu yok';
  if (c.players.length >= SQUAD_MAX) return `Kadro dolu (${SQUAD_MAX})`;
  if (s.cash < transferFee(p)) return 'Kasada yeterli para yok';
  return null;
}
/** haggle: pazarlık ederse %50 şansla %20 indirim, olmazsa oyuncu başka kulübe gider */
export function buyPlayer(s: GameState, id: string, haggle: boolean) {
  const c = s.club!;
  const p = c.market.find((x) => x.id === id)!;
  c.market = c.market.filter((x) => x.id !== id);
  let fee = transferFee(p);
  if (haggle) {
    if (rand(s) < 0.5) fee = Math.round((fee * 0.8) / 500) * 500;
    else { log(s, `${p.name} pazarlığı beğenmedi, başka kulübe imza attı.`, 'warn'); return; }
  }
  addCash(s, -fee, 'kulup', `Transfer: ${p.name}`);
  p.mood = 80;
  c.players.push(p);
  log(s, `${p.name} (${p.pos}, güç ${p.power}) ${money(fee)} bonservisle ${ek(c.name, 'e')} imza attı.`, 'good');
}
/** Satışta alınan bonservis: piyasa değerinin %75'i */
export const sellFee = (p: Player) => Math.round((transferFee(p) * 0.75) / 500) * 500;
export function canSell(s: GameState, id: string): string | null {
  const c = s.club;
  if (!c || !c.players.some((p) => p.id === id)) return 'Oyuncu yok';
  if (c.players.length <= SQUAD_MIN) return `Kadroda en az ${SQUAD_MIN} kişi kalmalı`;
  return null;
}
export function sellPlayer(s: GameState, id: string) {
  const c = s.club!;
  const p = c.players.find((x) => x.id === id)!;
  const fee = sellFee(p);
  c.players = c.players.filter((x) => x.id !== id);
  addCash(s, fee, 'kulup', `Satış: ${p.name}`);
  log(s, `${p.name} ${money(fee)} bonservisle satıldı.`, 'info');
}
export function setTactic(s: GameState, t: Club['tactic']) {
  if (s.club) s.club.tactic = t;
}

export const clubValue = (s: GameState) => (s.club ? s.club.players.reduce((a, p) => a + transferFee(p) * 0.5, 0) : 0);
