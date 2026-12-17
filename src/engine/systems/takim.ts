/**
 * Mahalle takımları: sahayı kiralayan, adı ve kaptanı olan, huyu ve sadakati
 * hafızada tutulan takımlar (panel kararı B6). Rezervasyonların çoğu bunlardan gelir.
 */
import { clamp, log } from '../helpers';
import { chance, pick, randRange } from '../rng';
import type { GameState, Team, TraitId } from '../types';

export const TRAITS: Record<TraitId, { label: string; hint: string }> = {
  sadik: { label: 'Sadık', hint: 'İptal etmez, kolay küsmez.' },
  cimri: { label: 'Pazarlıkçı', hint: 'Tek seferlik maçta %10 indirim ister.' },
  gurme: { label: 'Kantinci', hint: 'Maç sonu kantini %35 fazla doldurur.' },
  asabi: { label: 'Asabi', hint: 'Zemini çok yıpratır, sadakati çabuk iner çıkar.' },
  veresiye: { label: 'Veresiyeci', hint: '"Haftaya veririz" demeyi sever.' },
  titiz: { label: 'Titiz', hint: '%10 fazla öder ama saha kalitesine çok bakar.' },
};

/** Sahanın bilinen takımları. İlk 5'i oyun başında sabit (bkz. state.ts). */
const POOL: { id: string; name: string; captain: string; trait: TraitId; str: number }[] = [
  { id: 't1', name: 'Tornacılar Spor', captain: 'Hakan', trait: 'sadik', str: 62 },
  { id: 't2', name: 'Hastane FK', captain: 'Dr. Emre', trait: 'titiz', str: 55 },
  { id: 't3', name: 'Taksiciler Gücü', captain: 'Volkan', trait: 'veresiye', str: 70 },
  { id: 't4', name: 'Yazılımcılar United', captain: 'Kerem', trait: 'gurme', str: 48 },
  { id: 't5', name: 'Çarşı Veteranlar', captain: 'Selim Abi', trait: 'sadik', str: 52 },
  { id: 'm1', name: 'Kasap Gücü', captain: 'Okan', trait: 'asabi', str: 74 },
  { id: 'm2', name: 'Kargocular SK', captain: 'Ferhat', trait: 'cimri', str: 66 },
  { id: 'm3', name: 'Belediye Spor', captain: 'Murat', trait: 'gurme', str: 60 },
  { id: 'm4', name: 'Lise 2009', captain: 'Barış', trait: 'asabi', str: 78 },
  { id: 'm5', name: 'Muhtarlık FK', captain: 'Taner', trait: 'veresiye', str: 45 },
  { id: 'm6', name: 'Berberler Kartalları', captain: 'Cem', trait: 'cimri', str: 57 },
  { id: 'm7', name: 'Emlakçılar United', captain: 'Gökhan', trait: 'titiz', str: 64 },
];

const relOf = (t: TraitId) => (t === 'sadik' ? 0.93 : t === 'veresiye' ? 0.72 : t === 'asabi' ? 0.76 : 0.84);

/** Eski kayıtlar ve yeni oyun: havuzu tamamla, huysuz takımlara huy ver */
export function ensureTeams(s: GameState) {
  for (const p of POOL) {
    const t = s.pitch.teams.find((x) => x.id === p.id);
    if (t) { t.trait ??= p.trait; t.str ??= p.str; t.played ??= 0; continue; }
    s.pitch.teams.push({ id: p.id, name: p.name, captain: p.captain, regular: false, weekday: -1, hour: 0, price: 0, reliability: relOf(p.trait), satisfaction: 50, active: true, trait: p.trait, str: p.str, played: 0 });
  }
  for (const t of s.pitch.teams) { t.trait ??= 'sadik'; t.str ??= 55; t.played ??= 0; }
}

export const teams = (s: GameState) => s.pitch.teams;
export const activeTeams = (s: GameState) => s.pitch.teams.filter((t) => t.active);
export const traitOf = (t?: Team) => t?.trait;

// ── huyların etkisi (pitch.ts okur) ──
export const priceMul = (t?: Team) => (!t || t.regular ? 1 : t.trait === 'cimri' ? 0.9 : t.trait === 'titiz' ? 1.1 : 1);
export const kantinMul = (t?: Team) => (t?.trait === 'gurme' ? 1.35 : 1);
export const wearMul = (t?: Team) => (t?.trait === 'asabi' ? 1.4 : 1);
export const lateMul = (t?: Team) => (t?.trait === 'veresiye' ? 2 : 1);
export const satMul = (t?: Team) => (t?.trait === 'titiz' || t?.trait === 'asabi' ? 1.6 : t?.trait === 'sadik' ? 0.6 : 1);

/**
 * Telefonla arayan takım: çoğunlukla tanıdık bir mahalle takımı (sadakati yüksek olan daha sık arar),
 * arada bir yabancı takım. Bugün zaten sahada olan takım tekrar aramaz.
 */
export function callerTeam(s: GameState): Team | null {
  const today = new Set(s.pitch.slots.map((x) => x.teamId).filter(Boolean));
  const pool = s.pitch.teams.filter((t) => t.active && !t.regular && !today.has(t.id));
  if (!pool.length || chance(s, 0.2)) return null;
  const w = pool.map((t) => 0.3 + t.satisfaction / 100);
  let r = randRange(s, 0, w.reduce((a, b) => a + b, 0));
  for (let i = 0; i < pool.length; i++) if ((r -= w[i]) <= 0) return pool[i];
  return pool[pool.length - 1];
}

/** Maç sonu: sadakat ve maç sayısı */
export function afterMatch(s: GameState, t: Team, delta: number) {
  t.played = (t.played ?? 0) + 1;
  t.satisfaction = clamp(t.satisfaction + delta * satMul(t), 0, 100);
}

/** Skorun takıma etkisi: üç maç üst üste yenilen kaptan söylenir, seri galibiyet sahayı sevdirir */
export function afterScore(s: GameState, t: Team, m: { a: number; b: number }) {
  if (m.a === m.b) return;
  const won = m.a > m.b;
  t.run = won ? Math.min(0, t.run ?? 0) - 1 : Math.max(0, t.run ?? 0) + 1;
  if (t.run === 3) {
    t.satisfaction = clamp(t.satisfaction - 4 * satMul(t), 0, 100);
    log(s, `${t.captain} (${t.name}) söylendi: "Üç maçtır yeniliyoruz, bu sahada bizim şansımız yok."`, 'bad');
  } else if (t.run === -3) {
    t.satisfaction = clamp(t.satisfaction + 3, 0, 100);
    log(s, `${t.name} üç maçtır kazanıyor: "Abi bu saha bize uğurlu, saatimizi kimseye verme."`, 'good');
  }
}

/** Gece: küsen takımlar 8 gün sonra bir şans daha verir */
export function teamsDailyClose(s: GameState) {
  for (const t of s.pitch.teams) {
    if (t.active) { if (t.leftDay) t.leftDay = undefined; continue; }
    t.leftDay ??= s.day;
    if (s.day - t.leftDay >= 8 && chance(s, 0.25)) {
      t.active = true;
      t.regular = false;
      t.satisfaction = 40;
      t.leftDay = undefined;
      log(s, `${t.captain} (${t.name}) aradı: "Abi oranın sahası da kötüymüş, biz dönüyoruz."`, 'good');
    }
  }
}

/** Yeni mahalle takımı (galeriden araba alan müşterinin şirket takımı vb.) */
const CO = ['Nakliyat', 'İnşaat', 'Gıda', 'Tekstil', 'Sigorta', 'Mobilya', 'Matbaa', 'Eczane'];
const SUF = ['FK', 'Spor', 'Gücü', 'United', 'SK'];
export function addCompanyTeam(s: GameState, owner: string): Team | null {
  if (s.pitch.teams.filter((t) => t.active).length >= 18) return null;
  const name = `${pick(s, CO)} ${pick(s, SUF)}`;
  if (s.pitch.teams.some((t) => t.name === name)) return null;
  const trait = pick(s, Object.keys(TRAITS) as TraitId[]);
  const t: Team = { id: `c${++s.uidCounter}`, name, captain: owner, regular: false, weekday: -1, hour: 0, price: 0, reliability: relOf(trait), satisfaction: 58, active: true, trait, str: Math.round(randRange(s, 45, 75)), played: 0 };
  s.pitch.teams.push(t);
  return t;
}
