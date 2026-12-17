/**
 * Sahaya dokunup coşturma: maç oynanırken sahaya dokununca tribün coşar,
 * takım küçük bir bahşiş bırakır ve biraz memnun olur. Maç başına sınırlı;
 * ana RNG'ye dokunmaz, saat ilerlemez.
 */
import { hourLabel, round } from '../format';
import { addCash, adjSat, clamp } from '../helpers';
import type { GameState, PitchSlot } from '../types';

/** Bir maçta en çok kaç kez coşturulur */
export const CHEER_MAX = 3;
/** Her coşturmanın bahşiş payı: ilki tam, sonrakiler azalır */
const STEP = [1, 0.7, 0.5];

function hash(a: number, b: number) {
  let h = (a ^ 0x68e31da4) + b * 0x85ebca6b;
  h = Math.imul(h ^ (h >>> 16), 0x7feb352d);
  h = Math.imul(h ^ (h >>> 15), 0x846ca68b);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

export const liveSlot = (s: GameState) => s.pitch.slots.find((x) => x.status === 'oynaniyor');

export function canCheer(s: GameState): string | null {
  const sl = liveSlot(s);
  if (!sl) return 'Şu an sahada maç yok';
  if ((sl.cheer ?? 0) >= CHEER_MAX) return 'Tribün bu maçta yeterince coştu';
  return null;
}

/** Sıradaki coşturmanın bahşişi (deterministik: aynı maç, aynı sıra, aynı tutar) */
export function cheerTip(s: GameState, sl: PitchSlot) {
  const n = sl.cheer ?? 0;
  if (n >= CHEER_MAX) return 0;
  const base = 90 + hash(s.seed + sl.hour * 131, s.day * 8 + n) * 110; // 90..200 ₺
  return round(base * STEP[n] * (sl.lig !== undefined ? 1.3 : 1), 10);
}

/** Coştur: bahşiş, takım sadakati ve biraz memnuniyet. Bahşişi döndürür. */
export function cheer(s: GameState) {
  const sl = liveSlot(s)!;
  const tip = cheerTip(s, sl);
  sl.cheer = (sl.cheer ?? 0) + 1;
  if (tip > 0) addCash(s, tip, 'saha', `Tezahürat bahşişi · ${hourLabel(sl.hour)}`);
  const t = sl.teamId ? s.pitch.teams.find((x) => x.id === sl.teamId) : undefined;
  if (t) t.satisfaction = clamp(t.satisfaction + 1, 0, 100);
  adjSat(s, 0.3);
  return tip;
}
