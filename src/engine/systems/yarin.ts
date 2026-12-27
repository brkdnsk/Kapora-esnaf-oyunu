/**
 * Yarın ne var: gün sonu raporunun son sözü. Oyuncu bir gün daha oynamak için somut bir şey görür.
 * Randevu: ilandaki araca saatli müşteri; akşamdan duyurulur, ertesi gün söz verdiği saatte gelir.
 */
import { hourLabel } from '../format';
import { log, weekday } from '../helpers';
import type { GameState } from '../types';
import * as ajanda from './ajanda';
import { GALLERY_DAY } from './gallery';
import { KARAR_BY_ID } from '../content/kararlar';
import { MATCH_DAYS, nextMatch } from './kulup';
import { doorCard, ensure } from './rhythm';

export type YarinKind = 'karar' | 'randevu' | 'mac' | 'kupa' | 'lig' | 'tamir' | 'insaat' | 'sandik' | 'ozelgun';
export interface YarinLine { kind: YarinKind; title: string; sub?: string; ajanda?: ajanda.AjandaKind }

const BUYERS = ['Hasan Usta', 'Aysel Hanım', 'Selim Bey', 'Fadime Teyze', 'Gökhan', 'Onur', 'Şoför Nuri', 'Öğretmen Kadir'];
const RANDEVU_SANS = 0.4;
const hash = (a: number, b: number) => {
  let x = (a ^ 0x2f6e2b1) + Math.imul(b, 0x85ebca6b);
  x = Math.imul(x ^ (x >>> 15), 0x45d9f3b);
  x = Math.imul(x ^ (x >>> 16), 0x45d9f3b);
  return ((x ^ (x >>> 16)) >>> 0) / 4294967296;
};

/** Gece: yarın için randevu ayarla */
export function randevuNight(s: GameState) {
  s.randevu = undefined;
  const d = s.day + 1;
  if (d < GALLERY_DAY && (s.season ?? 1) === 1) return;
  const cars = s.gallery.vehicles.filter((v) => v.status === 'stokta' && v.listPrice && !v.deposit);
  if (!cars.length) return;
  // galerinin devredildiği gün mutlaka biri gelir
  if (d !== GALLERY_DAY && hash(s.seed, d) > RANDEVU_SANS) return;
  const v = cars[Math.floor(hash(s.seed + 1, d) * cars.length)];
  s.randevu = { day: d, hour: 11 + Math.floor(hash(s.seed + 2, d) * 5), carId: v.id, buyer: BUYERS[Math.floor(hash(s.seed + 3, d) * BUYERS.length)] };
}

/** Söz verdiği saatte gelir; o gün başka kapı müşterisi çıkmaz */
export function randevuHourly(s: GameState, H: number) {
  const r = s.randevu;
  if (!r || r.day !== s.day || r.hour !== H) return;
  s.randevu = undefined;
  const v = s.gallery.vehicles.find((x) => x.id === r.carId);
  if (!v || v.status !== 'stokta' || !v.listPrice || v.deposit) {
    log(s, `${r.buyer} randevusuna geldi ama araç artık satılık değildi; selam verip gitti.`, 'info');
    return;
  }
  ensure(s).door = 1;
  doorCard(s, v, r.buyer, true);
}

/** En çok merak ettiren önce */
export function yarin(s: GameState): YarinLine[] {
  const d = s.day + 1;
  const out: YarinLine[] = [];
  const b = s.karar?.bekleyen;
  const k = b && KARAR_BY_ID[b.id];
  if (b && k) out.push({ kind: 'karar', title: 'Kararının sonucu belli olacak', sub: `${k.title} · "${k.opts[b.i].l}"` });
  const r = s.randevu;
  if (r && r.day === d) {
    const v = s.gallery.vehicles.find((x) => x.id === r.carId);
    if (v) out.push({ kind: 'randevu', title: `${hourLabel(r.hour)}: ${r.buyer} arabaya bakmaya gelecek`, sub: v.title });
  }
  const c = s.club;
  const f = c && MATCH_DAYS.includes(weekday(d)) ? nextMatch(c) : null;
  if (c?.cup && !c.cup.out && !c.cup.champ && c.cup.days[c.cup.round] === d) out.push({ kind: 'kupa', title: 'Kupa maçın var', sub: `${c.name} sahaya çıkıyor` });
  else if (c && f) out.push({ kind: 'mac', title: 'Lig maçın var', sub: `${f.home} – ${f.away}` });
  const a = ajanda.kindOn(s, d);
  if (a) out.push({ kind: 'ozelgun', title: ajanda.AJANDA[a].title, sub: ajanda.AJANDA[a].tip, ajanda: a });
  const fix = s.lig && !s.lig.done ? s.lig.fix.find((x) => x.day === d) : undefined;
  if (fix) {
    const name = (id: string) => s.pitch.teams.find((t) => t.id === id)?.name ?? id;
    out.push({ kind: 'lig', title: 'Mahalle Ligi maçı', sub: `${name(fix.h)} – ${name(fix.a)}` });
  }
  const rep = s.gallery.vehicles.find((v) => v.status === 'tamirde' && v.repairReadyDay === d);
  if (rep) out.push({ kind: 'tamir', title: 'Tamirden araç çıkıyor', sub: rep.title });
  const ins = s.pitch.kompleks?.building;
  if (ins && ins.days - ins.done === 1) out.push({ kind: 'insaat', title: 'Yeni saha açılıyor', sub: 'İnşaatın son günü' });
  if (d % 7 === 0 && (s.career?.stars ?? 0) > 0) out.push({ kind: 'sandik', title: 'Haftalık sandık günü', sub: 'Üç işi bitirdiğin günler sayılır' });
  return out;
}
