/**
 * Ajanda: önceden duyurulan özel günler. Oyuncu bir iki gün önceden görür ve hazırlanır.
 * Günler tohumdan hesaplanır (RNG akışını bozmaz, kayıt gerektirmez).
 */
import type { GameState } from '../types';

export type AjandaKind = 'derbi' | 'yagmur' | 'maas' | 'arife' | 'konser';
export interface AjandaDef { title: string; short: string; effect: string; tip: string }
export const AJANDA: Record<AjandaKind, AjandaDef> = {
  derbi: {
    title: 'Derbi akşamı', short: 'Derbi',
    effect: 'Akşam herkes maçta: sahaya talep %28 düşer. Kahvehane "Maç yayını"ndaysa iki katı dolar.',
    tip: 'Kahvehaneyi maç yayınına al; sahada boş saatleri kapora istemeden yaz.',
  },
  yagmur: {
    title: 'Yağmur bekleniyor', short: 'Yağmur',
    effect: 'Akşam iptaller artar, talep %10 düşer.',
    tip: 'İptal kuralını "Yerine takım ara" yap; kaporalı takımlar daha az cayar.',
  },
  maas: {
    title: 'Maaş günü', short: 'Maaş günü',
    effect: 'Ceplerde para var: sahaya talep %20, galeriye alıcı %30 fazla.',
    tip: 'Araçları ilana koy, fiyatı biraz yukarıda tutabilirsin.',
  },
  arife: {
    title: 'Bayram arifesi', short: 'Arife',
    effect: 'Bayramdan önce araba alınır: galeriye alıcı %50 fazla. Akşam saha sakin (%18 az).',
    tip: 'Elindeki araçları bugün sat; saha akşamı için indirim düşünebilirsin.',
  },
  konser: {
    title: 'Mahallede konser', short: 'Konser',
    effect: 'Akşam mahalle kalabalık: sahaya talep %10, kantin %50 fazla.',
    tip: 'Kantin stoklarını doldur.',
  },
};

const hash = (n: number) => {
  let x = n | 0;
  x = Math.imul(x ^ (x >>> 16), 0x45d9f3b);
  x = Math.imul(x ^ (x >>> 16), 0x45d9f3b);
  return ((x ^ (x >>> 16)) >>> 0) / 4294967296;
};

/** O günün özel durumu (yoksa null). İlk 3 gün sakin. */
export function kindOn(s: GameState, day: number): AjandaKind | null {
  if (day < 4) return null;
  if (day % 15 === 0) return 'maas';
  const r = hash(s.seed * 131 + day * 7919);
  if (r < 0.07) return 'derbi';
  if (r < 0.15) return 'yagmur';
  if (r < 0.19) return 'konser';
  if (r < 0.215) return 'arife';
  return null;
}
export const today = (s: GameState) => kindOn(s, s.day);

/** Önümüzdeki n gün (bugün dahil) */
export function upcoming(s: GameState, n = 3) {
  const out: { day: number; kind: AjandaKind }[] = [];
  for (let d = s.day; d < s.day + n; d++) {
    const k = kindOn(s, d);
    if (k) out.push({ day: d, kind: k });
  }
  return out;
}

export function demandMul(s: GameState, hour: number) {
  switch (today(s)) {
    case 'derbi': return hour >= 19 ? 0.72 : 1;
    case 'yagmur': return 0.9;
    case 'maas': return 1.2;
    case 'konser': return hour >= 19 ? 1.1 : 1;
    case 'arife': return hour >= 19 ? 0.82 : 1;
    default: return 1;
  }
}
export const kantinMul = (s: GameState) => (today(s) === 'konser' ? 1.5 : 1);
export const buyerMul = (s: GameState) => (today(s) === 'arife' ? 1.5 : today(s) === 'maas' ? 1.3 : 1);
/** Kahvehane maç yayını modunda derbi gecesi */
export const kahveMacMul = (s: GameState, H: number) => (today(s) === 'derbi' && H >= 19 ? 2 : 1);
export const rainy = (s: GameState) => today(s) === 'yagmur';
