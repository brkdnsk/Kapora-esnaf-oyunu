/**
 * Usta defteri: oyunlar arası kalıcı ilerleme. Her oyun bitişinde (kazansan da kaybetsen de)
 * defter puanı birikir; puanla alınan küçük avantajlar sonraki her oyunun başında uygulanır.
 * Puanların saklanması arayüzün işi (cihazda); motor yalnızca hesaplar ve uygular.
 */
import type { GameState } from '../types';

export interface Perk { id: string; name: string; desc: string; cost: number }

export const PERKS: Perk[] = [
  { id: 'tanidik', name: 'Dayının tanıdıkları', desc: 'Oyuna +6 esnaf güveniyle başlarsın.', cost: 15 },
  { id: 'bakimli', name: 'Bakımlı devir', desc: 'Zemin, ışık, soyunma ve kantin +20 durumla başlar.', cost: 20 },
  { id: 'kenar', name: 'Yastık altı', desc: 'Başlangıç kasasına +15.000 ₺.', cost: 25 },
  { id: 'vade', name: 'Rıza\'yla aran iyi', desc: 'İlk senedin vadesi 2 gün sonra.', cost: 30 },
  { id: 'sabit', name: 'Eski müdavimler', desc: 'Cumartesi 21:00\'e bir sabit takım daha.', cost: 30 },
  { id: 'hafiza', name: 'Esnaf hafızası', desc: 'Rütbe puanı %15 fazla gelir.', cost: 40 },
];

export const perkOf = (id: string) => PERKS.find((p) => p.id === id);
export const hasPerk = (s: GameState, id: string) => !!s.perks?.includes(id);

/** Oyun sonunda deftere yazılacak puan */
export function earnedPoints(s: GameState) {
  const xp = s.career?.xp ?? 0;
  // tamamlanan her bölüm 15 puan (eski kayıtta kazanılmış sezon da sayılır)
  const chapters = Math.max(0, (s.chapter ?? s.season ?? 1) - 1) + (s.outcome?.won ? 1 : 0);
  return Math.max(1, Math.floor(xp / 40) + Math.floor(s.day / 2) + 15 * chapters);
}

/** Yeni oyunun başında kalıcı avantajları uygula */
export function applyPerks(s: GameState, ids: string[]) {
  const ok = ids.filter((id) => perkOf(id));
  if (!ok.length) return;
  s.perks = ok;
  if (ok.includes('tanidik')) s.trust = Math.min(100, s.trust + 6);
  if (ok.includes('bakimli')) for (const f of Object.values(s.pitch.facilities)) f.condition = Math.min(100, f.condition + 20);
  if (ok.includes('kenar')) { s.cash += 15000; s.dayStartCash = s.cash; }
  if (ok.includes('vade')) { const n = s.ledger.notes.find((x) => x.direction === 'borc'); if (n) n.dueDay += 2; }
  if (ok.includes('sabit'))
    s.pitch.teams.push({ id: 't6', name: 'Dayının Dostları', captain: 'Hüsnü Abi', regular: true, weekday: 5, hour: 21, price: 2500, reliability: 0.9, satisfaction: 65, active: true });
}

export const xpMul = (s: GameState) => (hasPerk(s, 'hafiza') ? 1.15 : 1);
