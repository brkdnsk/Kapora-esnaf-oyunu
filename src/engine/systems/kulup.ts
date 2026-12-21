/**
 * Kendi futbol takımın: tribün kurulunca kulüp açılır, Mahalle Ligi'nden başlanır.
 * Lig 8 takım, çift devre (14 hafta); maçlar çarşamba ve pazar 15:00'te. Eski kayıttaki tek devreli sezon 7 haftada biter, sonraki çift devreli olur. İlk iki üst lige çıkar.
 * Kadro, maaş, moral, sakatlık, transfer pazarı ve taktik var.
 */
import { money } from '../format';
import { districtOf } from './tasinma';
import { addCash, adjTrust, clamp, log, queueEvent, uid, weekday } from '../helpers';
import { pick, rand, randInt, randRange } from '../rng';
import type { Club, ClubKit, ClubMatch, GameState, LeagueTeam, LiveMatch, Player } from '../types';
import { CAPTAIN_BONUS, contrib, FORMATIONS, lineup, lineupSlots, powerAt } from './kadro';
import { POWER_MAX, potOf, potRoom, wageFor } from './antrenman';
import { kickoff, playedIds, poisson, scoreRow } from './mac';
import { lv } from './tesis';
export * from './kadro';
export * from './antrenman';
export * from './mac';
export * from './hazirlik';
export * from './kritik';
export * from './kupa';
import { cupDailyClose, cupHourly } from './kupa';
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
export const DEFAULT_KIT: ClubKit = { c2: '#1d2420', pattern: 'duz', crest: 'kalkan', symbol: 'harf' };
export const kitOf = (c: Club): ClubKit => ({ ...DEFAULT_KIT, ...(c.kit ?? {}) });
export const KIT_COLORS = ['#f3c94b', '#e8473c', '#3f8fe8', '#f4f4f4', '#1d2420', '#2fa85a', '#1f3a78', '#7d1f33', '#f08a3c', '#8a5cf0', '#22b8b0', '#ec6fa8', '#6b7570', '#c9a227'];

/** Hücum / orta saha / savunma ortalamaları (ilk 11, oynadıkları yere göre) */
export function lineRatings(c: Club) {
  const xi = lineupSlots(c).filter((x) => x.p);
  const avg = (pos: Player['pos'][]) => {
    const ps = xi.filter((x) => pos.includes(x.pos));
    return ps.length ? Math.round(ps.reduce((a, x) => a + powerAt(x.p!, x.pos), 0) / ps.length) : 0;
  };
  return { hucum: avg(['F']), orta: avg(['O']), savunma: avg(['D', 'K']) };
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
  for (const t of c.cup?.teams ?? []) if (t.me) t.name = n;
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
export const RIVAL_A = ['Yeşilova', 'Gültepe', 'Karşıyaka', 'Esentepe', 'Bahçelievler', 'Tepebaşı', 'Ulus', 'Çamlık', 'Kocatepe', 'Fevzipaşa', 'Hürriyet', 'Kurtuluş', 'Barbaros', 'Cumhuriyet', 'Akdeniz', 'Sakarya'];
export const RIVAL_B = ['Spor', 'Gençlik', 'FK', 'Belediyespor', 'Gücü', 'İdman Yurdu', 'SK'];

export const tierBase = (tier: number) => 38 + (tier - 1) * 9;
export const club = (s: GameState) => s.club;

function mkPlayer(s: GameState, tier: number, pos: Player['pos'], boost = 0): Player {
  const power = Math.round(clamp(tierBase(tier) + randRange(s, -9, 8) + boost, 20, 95));
  const age = randInt(s, 18, 33);
  return {
    id: uid(s, 'pl'),
    name: `${pick(s, FIRST)} ${pick(s, LAST)}`,
    pos,
    age,
    power,
    pot: Math.round(Math.min(POWER_MAX, power + potRoom(age, rand(s)))),
    wage: wageFor(power),
    mood: 70,
    injured: 0,
  };
}
/** Bonservis: güç ve yaş; önü açık oyuncu biraz daha pahalı */
export const transferFee = (p: Player) => Math.round((p.power * p.power * 9 * (p.age < 24 ? 1.3 : p.age > 30 ? 0.7 : 1) * (1 + (potOf(p) - p.power) * 0.006)) / 500) * 500;

function rivals(s: GameState, tier: number, myName: string): LeagueTeam[] {
  const used = new Set<string>([myName.split(' ')[0]]);
  const out: LeagueTeam[] = [];
  while (out.length < LEAGUE_TEAMS - 1) {
    const first = pick(s, RIVAL_A);
    if (used.has(first)) continue;
    used.add(first);
    const n = `${first} ${pick(s, RIVAL_B)}`;
    out.push({ name: n, power: Math.round(tierBase(tier) + districtOf(s).rival + randRange(s, -6, 7)), pts: 0, gf: 0, ga: 0, played: 0 });
  }
  return out;
}

/** Ligde olmayan bir rakip adı */
export function rivalName(s: GameState, taken: string[]) {
  for (;;) {
    const a = pick(s, RIVAL_A);
    if (!taken.some((t) => t.startsWith(a))) return `${a} ${pick(s, RIVAL_B)}`;
  }
}

/** Takım sayısı, tek devrenin hafta sayısı */
export const LEAGUE_TEAMS = 8;
export const HALF_WEEKS = LEAGUE_TEAMS - 1;

/** Çift devre fikstür (çember yöntemi): ikinci devrede ev sahipleri değişir */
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
  const w1 = names.length - 1;
  return [...out, ...out.map((f) => ({ week: f.week + w1, home: f.away, away: f.home }))];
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
  // önceki semtten gelen kulüp: aynı adla kurulursa forması ve arması da gelir
  const pre = s.clubPreset;
  if (pre?.kit && pre.name === c.name) c.kit = { ...pre.kit };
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
export function teamPower(s: GameState, c: Club) {
  const xi = lineupSlots(c).filter((x) => x.p);
  if (!xi.length) return 10;
  const avg = xi.reduce((a, x) => a + contrib(x.p!, x.pos), 0) / 11; // eksik oyuncu gücü düşürür
  const capt = c.captain && xi.some((x) => x.p!.id === c.captain) ? CAPTAIN_BONUS : 0;
  return avg * (xi.length < 11 ? 0.85 : 1) + lv(s, 'fizyo') * 0.6 + capt;
}

/** Rakiplerin kendi aralarındaki maçı: anında biter */
function play(s: GameState, home: LeagueTeam, away: LeagueTeam) {
  const hg = poisson(s, 1.35 * Math.pow(home.power / away.power, 1.6) + 0.15);
  const ag = poisson(s, 1.15 * Math.pow(away.power / home.power, 1.6));
  scoreRow(home, hg, ag);
  scoreRow(away, ag, hg);
  return [hg, ag] as const;
}

export const sortedTable = (c: Club) => [...c.table].sort((a, b) => b.pts - a.pts || b.gf - b.ga - (a.gf - a.ga) || b.gf - a.gf);
/** Sezonun hafta sayısı (eski kayıtlarda tek devre) */
export const weeksOf = (c: Club) => c.fixtures.reduce((a, f) => Math.max(a, f.week), 0);
export const nextMatch = (c: Club) => c.fixtures.find((f) => f.week === c.week && (f.home === c.name || f.away === c.name));
/** Son maçlarımız, eskiden yeniye: G, B, M */
export const form = (c: Club, n = 5) =>
  c.fixtures
    .filter((f) => f.hg !== undefined && (f.home === c.name || f.away === c.name))
    .slice(-n)
    .map((f) => { const d = (f.hg! - f.ag!) * (f.home === c.name ? 1 : -1); return d > 0 ? 'G' : d === 0 ? 'B' : 'M'; });
export const isMatchDay = (s: GameState) => !!s.club && MATCH_DAYS.includes(weekday(s.day)) && !!nextMatch(s.club);

/** Saatlik: maç günü 15:00'te başlama düdüğü. Diğer maçlar anında biter, bizimki canlı oynanır. */
export function clubHourly(s: GameState, H: number) {
  const c = s.club;
  if (cupHourly(s, H)) return;
  if (!c || H !== MATCH_HOUR || !isMatchDay(s) || c.live?.day === s.day) return;
  const week = c.fixtures.filter((f) => f.week === c.week);
  for (const f of week) {
    const h = c.table.find((t) => t.name === f.home)!, a = c.table.find((t) => t.name === f.away)!;
    if (h.me || a.me) continue;
    const [hg, ag] = play(s, h, a);
    f.hg = hg; f.ag = ag;
  }
  const m = nextMatch(c)!;
  const home = m.home === c.name;
  kickoff(s, c, { opp: home ? m.away : m.home, home });
}

/** Galibiyet primi: lig basamağıyla büyür; forma sponsoru varsa daha cömert */
export const WIN_BONUS_BASE = 150, WIN_BONUS_TIER = 200, WIN_BONUS_FORMA = 1.5, DRAW_SHARE = 1 / 3;
/** Seri: her 3 galibiyette bir seri primi (3 maçlık prim) ve forma sponsoruna %10 zam */
export const STREAK_EVERY = 3, STREAK_RAISE = 0.1;
/** Maç havası: galibiyet +0,06, beraberlik −0,03, mağlubiyette yarıya iner */
export const HYPE_WIN = 0.06, HYPE_DRAW = -0.03, HYPE_MAX = 0.2;

export function winBonus(s: GameState, c: Club) {
  const forma = s.sponsor?.active.find((d) => d.slot === 'forma');
  return { amount: Math.round(((WIN_BONUS_BASE + c.tier * WIN_BONUS_TIER) * (forma ? WIN_BONUS_FORMA : 1)) / 10) * 10, firm: forma?.firm };
}

/** Lig sonucu parası ve havası: prim, seri, seyirci havası. RNG kullanmaz. */
export function resultMoney(s: GameState, c: Club, gf: number, ga: number) {
  const { amount, firm } = winBonus(s, c);
  const from = firm ? `${firm} (forma sponsoru)` : 'Mahalle esnafı';
  if (gf > ga) {
    addCash(s, amount, 'kulup', `Galibiyet primi: ${from}`);
    c.streak = (c.streak ?? 0) + 1;
    c.hype = Math.min(HYPE_MAX, (c.hype ?? 0) + HYPE_WIN);
    if (c.streak % STREAK_EVERY === 0) {
      addCash(s, amount * STREAK_EVERY, 'kulup', `Seri primi: üst üste ${c.streak} galibiyet`);
      const deal = s.sponsor?.active.find((d) => d.slot === 'forma');
      if (deal) deal.daily = Math.round((deal.daily * (1 + STREAK_RAISE)) / 10) * 10;
      log(s, `Üst üste ${c.streak} galibiyet! ${deal ? `${deal.firm} günlük ödemeyi ${money(deal.daily)}'ye çıkardı, ` : ''}seri primi ${money(amount * STREAK_EVERY)}.`, 'good');
    }
  } else {
    c.streak = 0;
    if (gf === ga) {
      addCash(s, Math.round((amount * DRAW_SHARE) / 10) * 10, 'kulup', `Beraberlik primi: ${from}`);
      c.hype = Math.max(0, (c.hype ?? 0) + HYPE_DRAW);
    } else c.hype = (c.hype ?? 0) / 2;
  }
}

/** İç saha lig maçının seyircisi ve bilet fiyatı */
export const crowd = (s: GameState, c: Club, good: boolean) => ({
  fans: Math.round((60 + c.tier * 70) * (hasTribun(s) ? 1 + lv(s, 'tribun') * 0.5 : NO_TRIBUN_FANS) * (good ? 1.1 : 0.9) * (c.lider ? LIDER_FANS : 1) * (1 + (c.hype ?? 0))),
  // çift devrede ev maçı oranı 4/7'den yarıya indi, üst lig gişesi geç geliyor: taban bilet 40'tan 60'a çıktı
  ticket: 60 + c.tier * 25,
});

/** Lig maçı sonrası: moral, sakatlık, gişe, tribün */
export function afterMyMatch(s: GameState, c: Club, L: LiveMatch) {
  const { gf, ga, home, opp } = L;
  const scorers = L.events.filter((e) => e.kind === 'gol' && e.me).map((e) => e.who ?? c.players.map((p) => p.name.split(' ')[0]).find((n) => e.text.includes(n)) ?? '?');
  c.lastResult = { opp, gf, ga, week: c.week, goals: scorers };
  const d = gf > ga ? 6 : gf === ga ? 0 : -6;
  const played = playedIds(L);
  for (const p of c.players) p.mood = clamp(p.mood + d + (played.has(p.id) ? 2 : -3), 10, 100);
  applyInjuries(s, c, L);
  // gişe bu maçın havasıyla; prim ve yeni hava sonra (sonraki iç saha maçına)
  if (home) {
    const { fans, ticket } = crowd(s, c, gf >= ga);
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
  resultMoney(s, c, gf, ga);
  const res = gf > ga ? 'kazandı' : gf === ga ? 'berabere kaldı' : 'kaybetti';
  log(s, `${c.name} ${gf}-${ga} ${opp} karşısında ${res}.${scorers.length ? ` Goller: ${scorers.join(', ')}.` : ''}`, gf > ga ? 'good' : gf === ga ? 'info' : 'bad');
}

export function applyInjuries(s: GameState, c: Club, L: LiveMatch) {
  for (const id of L.hurt ?? []) {
    const p = c.players.find((x) => x.id === id);
    if (!p) continue;
    p.injured = Math.max(1, Math.round(randInt(s, 3, 10) * (1 - lv(s, 'fizyo') * 0.22)));
    log(s, `${p.name} sakatlandı, ${p.injured} gün yok.`, 'warn');
  }
}

export function endLeagueSeason(s: GameState, c: Club) {
  const tab = sortedTable(c);
  const pos = tab.findIndex((t) => t.me) + 1;
  c.history.push({ season: c.history.length + 1, tier: c.tier, pos });
  // ödül sezonun uzunluğuyla orantılı: hafta başına kazanç değişmez
  const prize = Math.round((c.table.length - pos) * 2500 * c.tier * (weeksOf(c) / HALF_WEEKS));
  if (prize > 0) addCash(s, prize, 'kulup', `${TIERS[c.tier - 1]} sezon sonu ödülü (${pos}.)`);
  if (pos <= 2 && c.tier < TIERS.length) {
    c.tier++;
    adjTrust(s, 5);
    log(s, `${c.name} ${pos}. bitirdi ve ${TIERS[c.tier - 1]}'ne yükseldi!`, 'good');
  } else if (pos >= c.table.length && c.tier > 1) {
    c.tier--;
    log(s, `${c.name} son sırada bitirdi, ${TIERS[c.tier - 1]}'ne düştü.`, 'bad');
  } else log(s, `${c.name} ligi ${pos}. sırada bitirdi.`, pos <= 4 ? 'good' : 'info');
  for (const p of c.players) p.yellow = undefined;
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
    const fee = freshCap(s, p, transferFee(p) * randRange(s, 0.75, 1.15), 1);
    queueEvent(s, 'kulup_teklif', { id: p.id, name: p.name, fee, club: `${pick(s, RIVAL_A)} ${pick(s, RIVAL_B)}` });
  }
  if (s.day - c.marketDay >= 3) refreshMarket(s);
  cupDailyClose(s);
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
  p.since = s.day; p.paid = fee;
  c.players.push(p);
  ensureNumbers(c);
  log(s, `${p.name} (${p.pos}, güç ${p.power}) ${money(fee)} bonservisle ${ek(c.name, 'e')} imza attı.`, 'good');
}
/** Yeni alınan oyuncu 10 gün boyunca ödenenden pahalıya satılmaz: al-sat döngüsüyle para basılmasın */
export const FRESH_DAYS = 10;
const freshCap = (s: GameState, p: Player, fee: number, k: number) =>
  Math.round(Math.min(fee, p.paid !== undefined && s.day - (p.since ?? 0) < FRESH_DAYS ? p.paid * k : Infinity) / 500) * 500;
/** Satışta alınan bonservis: piyasa değerinin %75'i */
export const sellFee = (s: GameState, p: Player) => freshCap(s, p, transferFee(p) * 0.75, 0.9);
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
  const fee = sellFee(s, p);
  c.players = c.players.filter((x) => x.id !== id);
  if (c.captain === id) c.captain = undefined;
  addCash(s, fee, 'kulup', `Satış: ${p.name}`);
  log(s, `${p.name} ${money(fee)} bonservisle satıldı.`, 'info');
}
export function setTactic(s: GameState, t: Club['tactic']) {
  if (s.club) s.club.tactic = t;
}

export const clubValue = (s: GameState) => (s.club ? s.club.players.reduce((a, p) => a + (p.loanUntil ? 0 : transferFee(p) * 0.5), 0) : 0);
