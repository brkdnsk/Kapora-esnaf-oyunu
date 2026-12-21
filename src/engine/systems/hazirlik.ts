/**
 * Hazırlık maçı: puan, ceza ve sarı kart sayımı yok; biraz gelişim, moral ve bilet geliri var.
 * - Oyun takvimine göre haftada bir bedava hak (haftalık hedeflerle aynı hafta).
 * - Ek hak bağlantı noktası: `grantFriendly(s)`. İleride hak veren bir kaynak (ör. ödüllü reklam)
 *   gelirse yalnızca bunu çağırır; hakkın harcanması, sınırı ve ekran zaten `friendlyRights` üstünden çalışır.
 */
import { addCash, clamp, log } from '../helpers';
import type { Club, GameState, LiveMatch } from '../types';
import { develop } from './antrenman';
import { applyInjuries, crowd, isMatchDay, rivalName, teamPower } from './kulup';
import { isFit } from './kadro';
import { kickoff, playedIds } from './mac';
import { weekOf } from './sonsuz';
import { isCupDay } from './kupa';

export type FriendlyLevel = 'kolay' | 'denk' | 'zor';
/** pow: bizim güce göre rakip; xp: gelişim; crowd: lig maçı gişesinin payı */
export const FRIENDLY: Record<FriendlyLevel, { label: string; text: string; pow: number; xp: number; crowd: number }> = {
  kolay: { label: 'Kolay rakip', text: 'Moral toplarsın, az gelişir, az seyirci.', pow: 0.88, xp: 0.25, crowd: 0.14 },
  denk: { label: 'Denk rakip', text: 'Ortası: hem seyirci hem gelişim.', pow: 1, xp: 0.45, crowd: 0.2 },
  zor: { label: 'Güçlü rakip', text: 'En çok gelişim ve seyirci; yenilmek ayıp değil.', pow: 1.14, xp: 0.7, crowd: 0.27 },
};
export const FRIENDLY_FROM = 9;
export const FRIENDLY_TO = 18;
/** Biriktirilebilecek ek hak */
export const EXTRA_MAX = 2;

export const friendlyRights = (s: GameState) => ({
  free: s.club?.friendly?.week === weekOf(s.day) ? 0 : 1,
  extra: s.club?.friendly?.extra ?? 0,
  /** Yeni haftaya kaç gün var */
  resetIn: 7 - ((s.day - 1) % 7),
});

/** Ek hak verir. Bugün hiçbir yerden çağrılmaz; dış kaynaklar için tek kapı. Verildiyse true. */
export function grantFriendly(s: GameState, n = 1): boolean {
  const c = s.club;
  if (!c) return false;
  const extra = c.friendly?.extra ?? 0;
  if (extra >= EXTRA_MAX) return false;
  c.friendly = { ...c.friendly, extra: Math.min(EXTRA_MAX, extra + n) };
  return true;
}

export function canFriendly(s: GameState): string | null {
  const c = s.club;
  if (!c) return 'Önce kulüp kur';
  if (isMatchDay(s)) return 'Bugün lig maçı var';
  if (isCupDay(s)) return 'Bugün kupa maçı var';
  if (c.live?.day === s.day) return 'Bugün maç oynandı';
  const r = friendlyRights(s);
  if (r.free + r.extra <= 0) return `Bu haftaki hak kullanıldı, ${r.resetIn} gün sonra yenilenir`;
  if (s.minute < FRIENDLY_FROM * 60 || s.minute >= FRIENDLY_TO * 60) return `Hazırlık maçı ${String(FRIENDLY_FROM).padStart(2, '0')}:00-${FRIENDLY_TO}:00 arası`;
  if (c.players.filter(isFit).length < 11) return 'Sahaya çıkacak 11 sağlam oyuncu yok';
  return null;
}

export function startFriendly(s: GameState, lvl: FriendlyLevel) {
  const c = s.club!;
  // önce bedava hak, yoksa ek hak harcanır
  c.friendly = friendlyRights(s).free ? { ...c.friendly, week: weekOf(s.day) } : { ...c.friendly, extra: (c.friendly?.extra ?? 1) - 1 };
  kickoff(s, c, { opp: rivalName(s, c.table.map((t) => t.name)), home: true, pow: Math.max(20, Math.round(teamPower(s, c) * FRIENDLY[lvl].pow)), friendly: { lvl } });
}

/** Maç sonu: gelişim, moral, küçük gişe */
export function finishFriendly(s: GameState, c: Club, L: LiveMatch) {
  const F = FRIENDLY[L.friendly!.lvl];
  const played = playedIds(L), grew: string[] = [];
  const d = L.gf > L.ga ? 5 : L.gf === L.ga ? 3 : L.friendly!.lvl === 'zor' ? 1 : -1;
  for (const p of c.players) {
    if (!played.has(p.id)) continue;
    p.mood = clamp(p.mood + d, 10, 100);
    if (!p.loanUntil && develop(p, F.xp * (p.age <= 23 ? 1 : 0.5))) grew.push(p.name.split(' ')[0]);
  }
  applyInjuries(s, c, L);
  const g = crowd(s, c, L.gf >= L.ga);
  const fans = Math.round(g.fans * F.crowd * 2), ticket = Math.round(g.ticket / 2); // yarı fiyat bilet
  const income = fans * ticket;
  addCash(s, income, 'kulup', `Hazırlık maçı bileti (${fans} seyirci)`);
  L.friendly = { ...L.friendly!, fans, income, grew };
  log(s, `Hazırlık maçı: ${c.name} ${L.gf}-${L.ga} ${L.opp}. ${fans} seyirci.${grew.length ? ` Gelişenler: ${grew.join(', ')}.` : ''}`, L.gf >= L.ga ? 'good' : 'info');
}
