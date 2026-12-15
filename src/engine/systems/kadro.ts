/**
 * İlk 11: otomatik (en güçlü) ya da elle seçilmiş.
 * - Her dizilişin 11 yuvası vardır (K, D.., O.., F..). Elle seçim `club.xi` içinde yuva sırasıyla oyuncu id'si tutar.
 * - Kayıttaki seçim hiç bozulmaz: sakat, cezalı, satılmış ya da kirası bitmiş oyuncunun yuvası her hesapta
 *   yedekten dolar; oyuncu iyileşince yerine döner.
 * - Yabancı mevkide oynayan oyuncunun gücü düşer.
 */
import type { Club, Formation, Player } from '../types';

export const FORMATIONS: Record<Formation, { need: Record<Player['pos'], number>; att: number; def: number; text: string }> = {
  '4-4-2': { need: { K: 1, D: 4, O: 4, F: 2 }, att: 0, def: 0, text: 'Dengeli, klasik.' },
  '4-3-3': { need: { K: 1, D: 4, O: 3, F: 3 }, att: 0.15, def: 0.1, text: 'Üç forvet: daha çok gol atar, daha çok yer.' },
  '3-5-2': { need: { K: 1, D: 3, O: 5, F: 2 }, att: 0.06, def: 0.06, text: 'Orta saha kalabalık, kanatlar açık.' },
  '4-5-1': { need: { K: 1, D: 4, O: 5, F: 1 }, att: -0.1, def: -0.12, text: 'Tek forvet: az gol, az risk.' },
  '5-3-2': { need: { K: 1, D: 5, O: 3, F: 2 }, att: -0.15, def: -0.22, text: 'Beşli savunma: otobüsü çek.' },
};
export const FORMATION_KEYS = Object.keys(FORMATIONS) as Formation[];
export const CAPTAIN_BONUS = 0.6;

export type Pos = Player['pos'];
export interface Slot { i: number; pos: Pos; p: Player | null }

/** Dizilişin yuvaları: kaleciden forvete */
export const slotsOf = (f: Formation): Pos[] =>
  (['K', 'D', 'O', 'F'] as const).flatMap((pos) => Array.from({ length: FORMATIONS[f].need[pos] }, () => pos));

/** Mevki uyumu: kendi yeri 1, komşu mevki 0,8, uzak mevki 0,65, kaleci karışırsa 0,5 */
export function posFit(own: Pos, at: Pos) {
  if (own === at) return 1;
  if (own === 'K' || at === 'K') return 0.5;
  return own === 'O' || at === 'O' ? 0.8 : 0.65;
}
/** Oyuncunun bu yuvadaki gücü (kartta görünen) */
export const powerAt = (p: Player, at: Pos) => Math.round(p.power * posFit(p.pos, at));
export const moodMul = (p: Player) => 0.85 + p.mood / 650;
/** Takım gücüne katkısı */
export const contrib = (p: Player, at: Pos) => p.power * posFit(p.pos, at) * moodMul(p);

/** Oynamaya hazır mı: neden oynayamaz */
export const unfitReason = (p: Player): string | null => (p.injured > 0 ? `Sakat, ${p.injured} gün yok` : p.ban ? `Cezalı, ${p.ban} maç yok` : null);
export const isFit = (p: Player) => !unfitReason(p);

/**
 * En güçlü dağılım (Macar yöntemi): yuvalara oyuncuları toplam katkı en büyük olacak şekilde dizer.
 * Oyuncu azsa bazı yuvalar boş kalır.
 */
function assign(slots: Pos[], players: Player[], captain?: string): (Player | null)[] {
  const n = slots.length;
  if (!n) return [];
  const m = Math.max(players.length, n);
  const cost = (i: number, j: number) => {
    const p = players[j];
    return p ? -(contrib(p, slots[i]) + (p.id === captain ? CAPTAIN_BONUS * 11 : 0)) : 0;
  };
  const u = Array(n + 1).fill(0), v = Array(m + 1).fill(0), match = Array(m + 1).fill(0), way = Array(m + 1).fill(0);
  for (let i = 1; i <= n; i++) {
    match[0] = i;
    let j0 = 0;
    const min = Array(m + 1).fill(Infinity), used = Array(m + 1).fill(false);
    do {
      used[j0] = true;
      const i0 = match[j0];
      let delta = Infinity, j1 = 0;
      for (let j = 1; j <= m; j++) {
        if (used[j]) continue;
        const cur = cost(i0 - 1, j - 1) - u[i0] - v[j];
        if (cur < min[j]) { min[j] = cur; way[j] = j0; }
        if (min[j] < delta) { delta = min[j]; j1 = j; }
      }
      for (let j = 0; j <= m; j++) {
        if (used[j]) { u[match[j]] += delta; v[j] -= delta; } else min[j] -= delta;
      }
      j0 = j1;
    } while (match[j0] !== 0);
    do { const j1 = way[j0]; match[j0] = match[j1]; j0 = j1; } while (j0);
  }
  const out: (Player | null)[] = Array(n).fill(null);
  for (let j = 1; j <= m; j++) if (match[j]) out[match[j] - 1] = players[j - 1] ?? null;
  return out;
}

/** Aynı mevkideki yuvalar güçlüden zayıfa dizilsin ki kartlar yer değiştirip durmasın */
function tidy(slots: Pos[], ps: (Player | null)[]) {
  const out = [...ps];
  for (const pos of ['K', 'D', 'O', 'F'] as const) {
    const ix = slots.flatMap((p, i) => (p === pos ? [i] : []));
    const sorted = ix.map((i) => ps[i]).sort((a, b) => (b ? powerAt(b, pos) : -1) - (a ? powerAt(a, pos) : -1));
    ix.forEach((i, k) => { out[i] = sorted[k]; });
  }
  return out;
}

const formationOf = (c: Club): Formation => c.formation ?? '4-4-2';

/** Sahaya çıkacak 11, yuva yuva */
export function lineupSlots(c: Club): Slot[] {
  const slots = slotsOf(formationOf(c));
  const fit = c.players.filter(isFit);
  let ps: (Player | null)[];
  if (!c.xi) ps = tidy(slots, assign(slots, fit, c.captain));
  else {
    const used = new Set<string>();
    ps = slots.map((_, i) => {
      const p = fit.find((x) => x.id === c.xi![i]);
      if (!p || used.has(p.id)) return null;
      used.add(p.id);
      return p;
    });
    const holes = ps.flatMap((p, i) => (p ? [] : [i]));
    if (holes.length) assign(holes.map((i) => slots[i]), fit.filter((p) => !used.has(p.id)), c.captain).forEach((p, k) => { ps[holes[k]] = p; });
  }
  return slots.map((pos, i) => ({ i, pos, p: ps[i] }));
}
export const lineup = (c: Club): Player[] => lineupSlots(c).flatMap((x) => (x.p ? [x.p] : []));

/** Elle kadro: iki kartın yerini değiştirir. Hedef oyuncu id'si ya da boş yuva için "slot:3". */
export function canSwap(c: Club | undefined, a: string, b: string): string | null {
  if (!c || a === b) return 'Aynı oyuncu';
  const slots = lineupSlots(c);
  const at = (k: string) => (k.startsWith('slot:') ? slots[+k.slice(5)]?.i ?? -1 : slots.findIndex((x) => x.p?.id === k));
  const ia = at(a), ib = at(b);
  const pl = (k: string) => c.players.find((p) => p.id === k);
  if ((!pl(a) && ia < 0) || (!pl(b) && ib < 0)) return 'Oyuncu yok';
  if (ia < 0 && ib < 0) return 'İkisi de yedek: birini sahadan seç';
  for (const [k, i] of [[a, ia], [b, ib]] as const) {
    const p = pl(k);
    const why = i < 0 && p ? unfitReason(p) : null;
    if (why) return `${p!.name}: ${why}`;
  }
  return null;
}
export function swapXi(c: Club, a: string, b: string) {
  const slots = lineupSlots(c);
  const shown = slots.map((x) => x.p?.id ?? null);
  const at = (k: string) => (k.startsWith('slot:') ? +k.slice(5) : shown.indexOf(k));
  const ia = at(a), ib = at(b);
  const ida = a.startsWith('slot:') ? shown[ia] : a, idb = b.startsWith('slot:') ? shown[ib] : b;
  // dokunulmayan yuvalarda kayıtlı seçim kalır: sakat oyuncu dönünce yerini bulur
  const xi: (string | null)[] = c.xi ? slots.map((_, i) => c.xi![i] ?? null) : [...shown];
  for (let i = 0; i < xi.length; i++) if (xi[i] && (xi[i] === ida || xi[i] === idb)) xi[i] = null;
  if (ia >= 0) xi[ia] = idb;
  if (ib >= 0) xi[ib] = ida;
  c.xi = xi;
}
/** En güçlü 11: elle seçimi bırakır */
export const autoXi = (c: Club) => { c.xi = undefined; };

/** Diziliş değişince elle seçilen 11 korunur, yeni yuvalara en uygun şekilde dağılır */
export function setFormation(c: Club, f: Formation) {
  if (c.xi) {
    const keep = lineup(c);
    const slots = slotsOf(f);
    c.formation = f;
    c.xi = tidy(slots, assign(slots, keep, c.captain)).map((p) => p?.id ?? null);
  } else c.formation = f;
}
