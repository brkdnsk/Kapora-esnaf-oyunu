/**
 * Nadir araç koleksiyonu: oto pazarına ara sıra nostaljik bir model düşer (marka yok).
 * Galerine giren her yeni model albüme yazılır; albüm büyüdükçe galerinin adı çıkar.
 * Hangi ilanın nadir olacağı tohumdan hesaplanır (RNG akışını bozmaz).
 */
import { round } from '../format';
import { adjTrust, addCash, log } from '../helpers';
import type { CarOffer, GameState, Vehicle } from '../types';
import { gainXp } from './career';

export interface NadirDef { id: string; title: string; base: number; story: string }
export const NADIR: NadirDef[] = [
  { id: 'taksi', title: '1979 Emekli Taksi', base: 480000, story: 'Kırk yıl durakta beklemiş, taksimetresi hâlâ yerinde.' },
  { id: 'kamyonet', title: '1982 Emektar Kamyonet', base: 520000, story: 'Pazarcı Ali\'nin babasından kalma; kasası domates kokuyor.' },
  { id: 'station', title: '1989 Efsane Station', base: 610000, story: 'Bütün aile tatile bununla gitmiş; bagajda eski bir harita var.' },
  { id: 'minibus', title: '1984 Dolmuş Minibüs', base: 700000, story: 'Kapısı iple açılıyor, tavanında "Allah korusun" yazıyor.' },
  { id: 'ralli', title: '1993 Ralli Hatchback', base: 840000, story: 'Sahibi gençken yarışlara girmiş; koltuklar hâlâ kovalı.' },
  { id: 'coupe', title: '1976 Klasik Coupé', base: 900000, story: 'Krom tamponları pırıl pırıl; düğün arabası olmuş.' },
  { id: 'spor', title: '1985 Kırmızı Spor', base: 1300000, story: 'Mahallenin bütün çocukları bunun posterini asmış.' },
  { id: 'cabrio', title: '1971 Üstü Açık', base: 1600000, story: 'Tentesi yeni dikilmiş; motoru ilk marşta çalışıyor.' },
];
export const MILESTONES = [
  { n: 3, text: 'Koleksiyoncu adın çıktı: galeriye alıcı %8 fazla uğrar.' },
  { n: 6, text: 'Meraklılar galerini gezmeye geliyor: esnaf güveni +5.' },
  { n: 8, text: 'Albüm tamam! Gazete haber yaptı: 50.000 ₺ reklam geliri.' },
];

const hash = (n: number) => {
  let x = n | 0;
  x = Math.imul(x ^ (x >>> 16), 0x45d9f3b);
  x = Math.imul(x ^ (x >>> 16), 0x45d9f3b);
  return ((x ^ (x >>> 16)) >>> 0) / 4294967296;
};

export const album = (s: GameState) => s.koleksiyon ?? [];
export const nadirOf = (v: Vehicle) => NADIR.find((n) => n.id === v.nadir);
/** Albüm 3 ve üstüyse alıcı çarpanı */
export const buyerMul = (s: GameState) => (album(s).length >= 3 ? 1.08 : 1);

/** Sabah: yeni düşen ilanlardan biri ara sıra nadir olur (6. günden sonra, ~%5) */
export function maybeNadir(s: GameState, fresh: CarOffer[]) {
  if (s.day < 6) return;
  fresh.forEach((o, i) => {
    if (hash(s.seed * 7 + s.day * 131 + i * 17) >= 0.05) return;
    if (s.gallery.offers.some((x) => x.vehicle.nadir) || s.gallery.vehicles.some((v) => v.nadir && v.status !== 'satildi')) return;
    const left = NADIR.filter((n) => !album(s).includes(n.id));
    const pool = left.length ? left : NADIR;
    const d = pool[Math.floor(hash(s.seed + s.day * 3 + i) * pool.length)];
    const v = o.vehicle;
    const old = v.marketValue - v.revealed.reduce((a, x) => a + x.valueHit, 0);
    v.nadir = d.id;
    v.title = d.title;
    v.segment = 'Klasik';
    v.year = Number(d.title.slice(0, 4));
    v.marketValue = round(d.base * s.gallery.index * (0.9 + hash(s.seed + s.day) * 0.2), 1000);
    v.story = d.story;
    v.storyLie = false;
    const vis = v.marketValue - v.revealed.reduce((a, x) => a + x.valueHit, 0);
    const k = vis / Math.max(1, old);
    o.ask = round(o.ask * k, 1000);
    o.reservation = round(o.reservation * k, 1000);
    o.acceptsSenet = false;
    o.expiresDay = Math.max(o.expiresDay, s.day + 1);
    log(s, `Oto pazarında nadir bir parça: ${d.title}! Meraklısı çok, iki gün durmaz.`, 'good');
  });
}

/** Galeriye giren nadir araç albüme yazılır (her adımdan sonra çağrılır, ucuz) */
export function collect(s: GameState) {
  for (const v of s.gallery.vehicles) {
    if (!v.nadir || album(s).includes(v.nadir)) continue;
    s.koleksiyon = [...album(s), v.nadir];
    const n = s.koleksiyon.length;
    adjTrust(s, 2);
    gainXp(s, 30);
    log(s, `Albüme eklendi: ${v.title} (${n}/${NADIR.length}).`, 'good');
    const m = MILESTONES.find((x) => x.n === n);
    if (m) {
      log(s, m.text, 'good');
      if (n === 6) adjTrust(s, 5);
      if (n === 8) addCash(s, 50000, 'yan_gelir', 'Koleksiyon haberi reklam geliri');
    }
  }
}
