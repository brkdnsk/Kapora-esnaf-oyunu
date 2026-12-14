/**
 * Mahalle ligi (panel kararı B7): sahanın kendi ligi. 6 mahalle takımı, tek devre,
 * 15 maç; her akşam bir lig maçı bizim sahada oynanır. Takımlar katılım ücreti öder,
 * lig maçı iki takımın ortak kirasıdır ve kantini doldurur. Sonunda kupa.
 */
import { hourLabel, money, round } from '../format';
import { addCash, adjTrust, clamp, log, queueEvent } from '../helpers';
import { randRange } from '../rng';
import type { GameState, Lig, LigFix, Team } from '../types';
import { bookSlot, slotAt } from './pitch';

export const LIG_SIZE = 6;
export const LIG_COST = 6000;
export const LIG_FEE = 1000;
export const LIG_PRICE_MUL = 1.1;
export const LIG_KANTIN_MUL = 1.3;
export const LIG_MIN_DAY = 2;
/** Lig maçını izlemeye gelenlerin çay-çekirdek parası: her ligde biraz artar */
export const ligCrowd = (n: number) => 300 + Math.min(4, n - 1) * 100;
/** Lig sürerken mahalle konuşur: saha talebi */
export const LIG_LIVE_DEMAND = 1.05;
/** Şampiyonluktan sonra bir hafta */
export const LIG_BUZZ = 1.1;
export const LIG_BUZZ_DAYS = 7;
/** Sezon sonu esnaf sponsorluğu */
export const ligSponsor = (n: number) => 3000 + Math.min(5, n - 1) * 1000;

/** Ligin saha talebine etkisi */
export function ligDemandMul(s: GameState) {
  if (ligActive(s)) return LIG_LIVE_DEMAND;
  return (s.lig?.buzzUntil ?? 0) >= s.day ? LIG_BUZZ : 1;
}

export const ligOf = (s: GameState) => s.lig;
export const ligActive = (s: GameState) => !!s.lig && !s.lig.done;
const team = (s: GameState, id: string) => s.pitch.teams.find((t) => t.id === id);
export const teamName = (s: GameState, id: string) => team(s, id)?.name ?? '?';

export function canStartLig(s: GameState): string | null {
  if (ligActive(s)) return 'Lig sürüyor';
  if (s.day < LIG_MIN_DAY) return `${LIG_MIN_DAY}. günden itibaren`;
  if (s.pitch.teams.filter((t) => t.active).length < LIG_SIZE) return `En az ${LIG_SIZE} takım lazım`;
  if (s.cash < LIG_COST) return 'Kasada yeterli para yok';
  return null;
}

/** Tek devre fikstürü (çember yöntemi): 5 hafta × 3 maç, günde bir maç */
function fixtures(ids: string[], day0: number): LigFix[] {
  const n = ids.length;
  const arr = [...ids];
  const out: LigFix[] = [];
  for (let r = 0; r < n - 1; r++) {
    for (let i = 0; i < n / 2; i++) {
      const [h, a] = r % 2 ? [arr[n - 1 - i], arr[i]] : [arr[i], arr[n - 1 - i]];
      out.push({ day: day0 + out.length, h, a });
    }
    arr.splice(1, 0, arr.pop()!);
  }
  return out;
}

export function startLig(s: GameState) {
  const picked = s.pitch.teams
    .filter((t) => t.active)
    .sort((a, b) => (b.played ?? 0) * 2 + b.satisfaction - ((a.played ?? 0) * 2 + a.satisfaction))
    .slice(0, LIG_SIZE);
  const n = (s.lig?.n ?? 0) + 1;
  addCash(s, -LIG_COST, 'saha', `Mahalle Ligi ${n}: kupa, hakem, forma numarası`);
  addCash(s, LIG_FEE * picked.length, 'saha', `Mahalle Ligi ${n}: katılım ücretleri`);
  s.lig = { n, teams: picked.map((t) => t.id), fix: fixtures(picked.map((t) => t.id), s.day + 1), startDay: s.day, hour: 21, history: s.lig?.history ?? [] };
  for (const t of picked) t.satisfaction = clamp(t.satisfaction + 6, 0, 100);
  log(s, `Mahalle Ligi ${n} kuruldu: ${picked.map((t) => t.name).join(', ')}. Yarından itibaren her akşam bir lig maçı.`, 'good');
}

/** Sabah: bugünün lig maçını sahaya yaz. Boş saat yoksa maç (ve sonrakiler) bir gün kayar. */
export function ligMorning(s: GameState) {
  const L = s.lig;
  if (!L || L.done) return;
  const i = L.fix.findIndex((f) => f.gh === undefined && f.day <= s.day);
  if (i < 0) return;
  const f = L.fix[i];
  const order = [L.hour, 20, 22, 19, 23].filter((h, k, a) => a.indexOf(h) === k);
  const hour = order.find((h) => slotAt(s, h)?.status === 'bos');
  if (hour === undefined) {
    for (const x of L.fix) if (x.gh === undefined && x.day >= f.day) x.day++;
    log(s, `Akşam saatleri dolu: ${teamName(s, f.h)} – ${teamName(s, f.a)} lig maçı yarına kaldı.`, 'warn');
    return;
  }
  const h = team(s, f.h);
  bookSlot(s, hour, { name: `${teamName(s, f.h)} – ${teamName(s, f.a)}`, captain: h?.captain ?? '', reliability: 0.98, price: round(s.pitch.basePrice * LIG_PRICE_MUL, 100) });
  slotAt(s, hour)!.lig = i;
}

/** Maç bitince skor: güç + sadakat + iç saha + şans */
function goals(t: Team | undefined, home: boolean, s: GameState) {
  const str = (t?.str ?? 55) + (t?.satisfaction ?? 50) / 10 + (home ? 3 : 0);
  return Math.max(0, Math.round(randRange(s, 0, 4.5) + (str - 58) / 10 + randRange(s, 0, 2.5)));
}

export function ligPlayed(s: GameState, i: number, earned = 0) {
  const L = s.lig;
  if (!L) return;
  const f = L.fix[i];
  if (!f || f.gh !== undefined) return;
  const crowd = ligCrowd(L.n);
  addCash(s, crowd, 'saha', `Lig maçı seyircisi: çay, çekirdek, simit`);
  L.earn = (L.earn ?? 0) + earned + crowd;
  const H = team(s, f.h), A = team(s, f.a);
  f.gh = goals(H, true, s);
  f.ga = goals(A, false, s);
  f.day = s.day;
  for (const t of [H, A]) if (t) { t.satisfaction = clamp(t.satisfaction + 1.5, 0, 100); t.played = (t.played ?? 0) + 1; }
  const wk = Math.floor(i / (LIG_SIZE / 2)) + 1;
  log(s, `Lig ${wk}. hafta: ${teamName(s, f.h)} ${f.gh}-${f.ga} ${teamName(s, f.a)}.`, 'info');
  if (L.fix.every((x) => x.gh !== undefined)) finishLig(s);
}

export interface Row { id: string; name: string; o: number; g: number; b: number; m: number; at: number; ye: number; p: number }
export function table(s: GameState): Row[] {
  const L = s.lig;
  if (!L) return [];
  const rows = new Map<string, Row>(L.teams.map((id) => [id, { id, name: teamName(s, id), o: 0, g: 0, b: 0, m: 0, at: 0, ye: 0, p: 0 }]));
  for (const f of L.fix) {
    if (f.gh === undefined || f.ga === undefined) continue;
    const h = rows.get(f.h)!, a = rows.get(f.a)!;
    h.o++; a.o++;
    h.at += f.gh; h.ye += f.ga; a.at += f.ga; a.ye += f.gh;
    if (f.gh > f.ga) { h.g++; a.m++; h.p += 3; } else if (f.gh < f.ga) { a.g++; h.m++; a.p += 3; } else { h.b++; a.b++; h.p++; a.p++; }
  }
  return [...rows.values()].sort((x, y) => y.p - x.p || y.at - y.ye - (x.at - x.ye) || y.at - x.at || x.name.localeCompare(y.name, 'tr'));
}

function finishLig(s: GameState) {
  const L = s.lig!;
  L.done = true;
  const champ = table(s)[0];
  L.history.push({ n: L.n, champ: champ.name });
  const t = team(s, champ.id);
  for (const id of L.teams) { const x = team(s, id); if (x) x.satisfaction = clamp(x.satisfaction + 5, 0, 100); }
  if (t) t.satisfaction = clamp(t.satisfaction + 10, 0, 100);
  adjTrust(s, 2);
  const sp = ligSponsor(L.n);
  addCash(s, sp, 'saha', `Mahalle Ligi ${L.n}: esnaf kupaya sponsor oldu`);
  L.earn = (L.earn ?? 0) + sp;
  L.buzzUntil = s.day + LIG_BUZZ_DAYS;
  log(s, `Lig bitti: bu lig kasaya toplam ${money(L.earn)} getirdi. Bir hafta boyunca herkes sahanı konuşacak (talep +%${Math.round((LIG_BUZZ - 1) * 100)}).`, 'good');
  queueEvent(s, 'lig_sampiyon', { n: L.n, champ: champ.name, captain: t?.captain ?? '', p: champ.p });
}

/** Bugünün lig maçı (Saha ekranı için) */
export function todayFix(s: GameState) {
  const L = s.lig;
  if (!L || L.done) return null;
  const slot = s.pitch.slots.find((x) => x.lig !== undefined);
  const f = slot ? L.fix[slot.lig!] : L.fix.find((x) => x.gh === undefined);
  return f ? { f, hour: slot?.hour, label: `${teamName(s, f.h)} – ${teamName(s, f.a)}`, today: !!slot, at: slot ? hourLabel(slot.hour) : '' } : null;
}

export const ligGain = () => `${LIG_SIZE} takım × ${money(LIG_FEE)} katılım; 15 akşam lig maçı (kira %${Math.round((LIG_PRICE_MUL - 1) * 100)} fazla, kantin %${Math.round((LIG_KANTIN_MUL - 1) * 100)} dolu)`;
