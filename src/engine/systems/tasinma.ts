/**
 * "Sat, yeni semtte baştan kur": bölümleri bitiren oyuncu tesisi satıp bir sonraki semtte yeniden
 * başlayabilir. Her semt daha pahalı ama daha kazançlı: kira, fiyat, talep ve rakip artar; her birinin
 * küçük bir kuralı var. Yanına küçük bir miras geçer (güvenin bir kısmı, 1-2 sadık takım, kulübün
 * adı ve arması, isteğe bağlı küçük sermaye). Ana RNG'ye dokunmaz.
 *
 * Eski kayıtlarda `district` yok: Eski Çarşı sayılır, hiçbir çarpan değişmez.
 */
import { clamp } from '../helpers';
import type { ClubKit, DistrictId, DistrictRecord, GameState, Legacy, Team } from '../types';
import { chapterNo, rankOf } from './career';
import { netWorth } from './finance';

export interface DistrictDef {
  id: DistrictId;
  name: string;
  /** Kısa kimlik: oyuncuya semtin havası */
  pitch: string;
  /** Küçük kural: oyunu değiştiren tek cümle */
  rule: string;
  rent: number;
  /** Saha fiyatı ve oyuncunun beklediği fiyat (talep bu fiyata göre ölçülür) */
  price: number;
  demand: number;
  debt: number;
  buyer: number;
  /** Kulüp liginde rakiplerin ek gücü */
  rival: number;
  /** Bu semtin müdavim takımları (Eski Çarşı'nınkiler state.ts'te) */
  regulars: [string, string][];
}

export const DISTRICTS: Record<DistrictId, DistrictDef> = {
  carsi: {
    id: 'carsi', name: 'Eski Çarşı', pitch: 'Dayının mahallesi. Herkes seni tanır, kimse fazla para vermez.', rule: 'Kural yok: öğrendiğin yer.',
    rent: 1, price: 1, demand: 1, debt: 1, buyer: 1, rival: 0, regulars: [],
  },
  istasyon: {
    id: 'istasyon', name: 'İstasyon Mahallesi', pitch: 'Tren yolunun dibinde, işten çıkan kalabalık. Kira da fiyat da çarşının üstünde.',
    rule: 'Yolcu kalabalığı: hafta içi akşam talebi %15 fazla, hafta sonu %15 az.',
    rent: 1.25, price: 1.2, demand: 1.06, debt: 1.13, buyer: 1.05, rival: 4,
    regulars: [['Makasçılar SK', 'Rasim'], ['Gişe Gücü', 'Nazlı'], ['Peronspor', 'Ufuk'], ['Vardiya FK', 'Sedat Abi'], ['Kondüktörler', 'İlyas']],
  },
  bag: {
    id: 'bag', name: 'Bağevleri Sitesi', pitch: 'Bahçeli siteler, titiz sakinler. Para bol, sabır az.',
    rule: 'Site yönetimi: 23:00 maçı yok (gürültü yasağı), ama kantin cirosu %30 fazla.',
    rent: 1.45, price: 1.35, demand: 1.1, debt: 1.17, buyer: 1.1, rival: 8,
    regulars: [['Site Yönetimi FK', 'Ahmet Bey'], ['Bağ Kartalları', 'Deniz'], ['Havuzbaşı SK', 'Serkan'], ['Doktorlar Birliği', 'Dr. Aslı'], ['Villa United', 'Mert']],
  },
  bulvar: {
    id: 'bulvar', name: 'Yeni Bulvar', pitch: 'Şehrin vitrini: pahalı kira, en yüksek fiyat, en sert rakip.',
    rule: 'Göz önündesin: esnaf güveninde her kazanç da her kayıp da 1,5 kat.',
    rent: 1.7, price: 1.5, demand: 1.14, debt: 1.26, buyer: 1.15, rival: 12,
    regulars: [['Plaza Spor', 'Can'], ['Bulvar Gençlik', 'Efe'], ['Avukatlar FK', 'Av. Zeynep'], ['Reklamcılar United', 'Tolga'], ['Borsa Gücü', 'Kaan']],
  },
};
export const DISTRICT_ORDER: DistrictId[] = ['carsi', 'istasyon', 'bag', 'bulvar'];

export const districtId = (s: GameState): DistrictId => s.district ?? 'carsi';
export const districtOf = (s: GameState) => DISTRICTS[districtId(s)];
export const districtIndex = (s: GameState) => DISTRICT_ORDER.indexOf(districtId(s));
export function nextDistrict(s: GameState): DistrictDef | null {
  const id = DISTRICT_ORDER[districtIndex(s) + 1];
  return id ? DISTRICTS[id] : null;
}

// ── semt kuralları (diğer sistemler çağırır) ──
/** Saha talebi: semtin genel çarpanı ve İstasyon'un hafta içi/sonu kuralı */
export function demandMul(s: GameState, wd: number) {
  const d = districtOf(s);
  const rule = d.id === 'istasyon' ? (wd >= 5 ? 0.85 : 1.15) : 1;
  return d.demand * rule;
}
/** Talebin ölçüldüğü fiyat: oyuncu bu semtte bu fiyatı normal bulur */
export const refPrice = (s: GameState) => 2500 * districtOf(s).price;
export const priceMin = (s: GameState) => Math.round((1800 * districtOf(s).price) / 100) * 100;
export const priceMax = (s: GameState) => Math.round((4200 * districtOf(s).price) / 100) * 100;
/** Bağevleri: 23:00 maçı yok */
export const noLateHour = (s: GameState) => districtId(s) === 'bag';
export const kantinMul = (s: GameState) => (districtId(s) === 'bag' ? 1.3 : 1);

// ── taşınma ──
/** En az iki bölüm bitmiş olmalı (ya da eski yapıda kazanılmış sezon) ve sırada semt olmalı */
export const RELOCATE_FROM_CHAPTER = 3;
export function relocateLocked(s: GameState): string | null {
  if (!nextDistrict(s)) return 'Son semttesin: şehrin vitrini senin';
  if (s.phase === 'over') return s.outcome?.won ? null : 'Batan tesis satılmaz';
  if (chapterNo(s) < RELOCATE_FROM_CHAPTER) return `${RELOCATE_FROM_CHAPTER - 1}. bölümü bitirince açılır`;
  if (s.negotiation || s.activeEvent || s.club?.live?.phase && s.club.live.phase !== 'bitti') return 'Önce elindeki işi bitir';
  return null;
}
export const canRelocate = (s: GameState) => !relocateLocked(s);

export const MAX_CAPITAL = 30000;
export const MAX_TRUST_CARRY = 8;
/** Sermaye: net durumun %8'i, en çok 30 bin (ilk günün senedini kapatmaya yetmez) */
export const capitalOf = (s: GameState) => Math.round(clamp(netWorth(s) * 0.08, 0, MAX_CAPITAL) / 1000) * 1000;
/** Güvenin bir kısmı: 40'ın üstündeki her 5 puana 1, en çok 8 */
export const trustCarry = (s: GameState) => clamp(Math.round((s.trust - 40) * 0.2), 0, MAX_TRUST_CARRY);
/** En sadık müdavimler (sadakat sırası) */
export function loyalTeams(s: GameState, n: number): Team[] {
  return s.pitch.teams
    .filter((t) => t.regular && t.active && t.weekday >= 0)
    .sort((a, b) => b.satisfaction - a.satisfaction || a.id.localeCompare(b.id))
    .slice(0, n);
}

export function districtRecord(s: GameState): DistrictRecord {
  return {
    district: districtId(s),
    days: s.day,
    chapters: Math.max(0, chapterNo(s) - 1),
    net: Math.round(netWorth(s)),
    rank: rankOf(s).name,
    ...(s.club ? { club: s.club.name, tier: s.club.tier } : {}),
  };
}

/**
 * Taşınırken yanına ne geçer. capital=true: küçük sermaye ve 1 sadık takım; false: sermaye yok, 2 sadık takım.
 */
export function buildLegacy(s: GameState, capital: boolean): Legacy {
  const to = nextDistrict(s)!.id;
  const kit: ClubKit | undefined = s.club?.kit ? { ...s.club.kit } : undefined;
  return {
    from: districtId(s),
    to,
    trust: trustCarry(s),
    capital: capital ? capitalOf(s) : 0,
    teams: loyalTeams(s, capital ? 1 : 2).map((t) => ({ ...t })),
    ...(s.club ? { club: { name: s.club.name, color: s.club.color, ...(kit ? { kit } : {}) } } : {}),
    history: [...(s.districtLog ?? []), districtRecord(s)],
    ...(s.sahaAdi ? { sahaAdi: s.sahaAdi } : {}),
  };
}

/** Yeni oyunun ilk sabahından önce: semtin çarpanları ve miras (state.ts çağırır) */
export function applyLegacy(s: GameState, L: Legacy) {
  const d = DISTRICTS[L.to];
  s.district = d.id;
  s.districtLog = L.history.map((h) => ({ ...h }));
  // fiyat ve senetler
  s.pitch.basePrice = Math.round((s.pitch.basePrice * d.price) / 100) * 100;
  for (const n of s.ledger.notes) if (n.direction === 'borc') n.amount = Math.round((n.amount * d.debt) / 50) * 50;
  // müdavimler: Eski Çarşı'nın takımları yerine bu semtinkiler
  let i = 0;
  for (const t of s.pitch.teams) {
    if (!t.regular || !/^t[1-5]$/.test(t.id)) continue;
    const r = d.regulars[i++];
    if (r) { t.name = r[0]; t.captain = r[1]; }
  }
  for (const t of s.pitch.teams) if (t.regular) t.price = Math.round((t.price * d.price) / 100) * 100;
  // sadık takımlar eski saatlerinde gelir; o gün o saatteki yerli takım başka güne kayar
  L.teams.forEach((lt, k) => {
    const clash = s.pitch.teams.find((t) => t.regular && t.weekday === lt.weekday && t.hour === lt.hour);
    if (clash) clash.hour = clash.hour === 22 ? 20 : 22;
    s.pitch.teams.push({
      ...lt,
      id: `l${k + 1}`,
      regular: true,
      active: true,
      satisfaction: clamp(lt.satisfaction, 55, 75),
      price: Math.round((lt.price * d.price) / 100) * 100,
      played: 0,
      loyal: L.from,
      since: undefined,
      askAt: undefined,
      missed: undefined,
    });
  });
  s.trust = clamp(s.trust + L.trust, 0, 100);
  if (L.capital > 0) { s.cash += L.capital; s.dayStartCash = s.cash; }
  if (L.club) s.clubPreset = { ...L.club };
  if (L.sahaAdi) s.sahaAdi = L.sahaAdi;
  s.legacy = { from: L.from, trust: L.trust, capital: L.capital, teams: L.teams.map((t) => t.name), ...(L.club ? { club: L.club.name } : {}) };
}

/** Yeni semtin tohumu: aynı oyundan aynı semte taşınma hep aynı başlar */
export function relocateSeed(s: GameState) {
  let h = (s.seed ^ 0x5bd1e995) + (districtIndex(s) + 1) * 0x27d4eb2d + s.day;
  h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d);
  h = Math.imul(h ^ (h >>> 12), 0x297a2d39);
  return (h ^ (h >>> 15)) >>> 0;
}
