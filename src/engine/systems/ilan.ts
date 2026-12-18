/**
 * İlan sahnesi: oto pazarındaki ilanın fırsat avı ipuçları. Hepsi ilanın gerçek
 * verisinden çıkar (fiyat/tahmin oranı, satıcı tipi, km, bilinen kusur, süre);
 * gizli bilgiyi doğrudan söylemez, zar atmaz.
 */
import { money } from '../format';
import type { CarOffer, GameState, Tone } from '../types';
import { carVisibleValue } from './gallery';

export interface Tip { tone: Tone; text: string }

/** Fiyat / tahmin oranı: 1'in altı piyasa altı */
export const askRatio = (o: CarOffer) => o.ask / Math.max(1, carVisibleValue(o.vehicle));

/** Fırsat derecesi: 3 kelepir, 2 makul, 1 pahalı */
export function firsat(o: CarOffer): { stars: 1 | 2 | 3; label: string } {
  const r = askRatio(o);
  // acil satıcının tabanı geniş: istenen fiyatı makulse bile pazarlıkla kelepir olur
  const room = o.sellerType === 'acil' ? 0.08 : o.sellerType === 'galerici' ? -0.03 : 0;
  const eff = r - room;
  if (eff <= 0.95) return { stars: 3, label: 'Kelepir' };
  if (eff <= 1.06) return { stars: 2, label: 'Makul' };
  return { stars: 1, label: 'Pahalı' };
}

/** Yaşına göre yıllık km */
export const kmPerYear = (o: CarOffer) => o.vehicle.km / Math.max(1, 2026 - o.vehicle.year);

export function tips(s: GameState, o: CarOffer): Tip[] {
  const v = o.vehicle;
  const out: Tip[] = [];
  const r = askRatio(o);
  if (r <= 0.95) out.push({ tone: 'good', text: `İstenen fiyat tahmininin %${Math.round((1 - r) * 100)} altında.` });
  else if (r >= 1.08) out.push({ tone: 'warn', text: `İstenen fiyat tahmininin %${Math.round((r - 1) * 100)} üstünde; pazarlıksız alma.` });
  if (o.sellerType === 'acil') out.push({ tone: 'good', text: 'Acil satıcı: nakit görünce epey iner.' });
  else if (o.sellerType === 'galerici') out.push({ tone: 'info', text: 'Galerici: tabanı yüksek, ama senet ve takas konuşur.' });
  else out.push({ tone: 'info', text: 'Sahibinden: arabayı sever, hikâyesini dinletir; orta pazarlık.' });
  const kpy = kmPerYear(o);
  if (kpy < 9500) out.push({ tone: 'info', text: `Yılına göre az yol (${Math.round(kpy / 1000)} bin km/yıl). İyi satar, ama ekspertizsiz kilometreye güvenme.` });
  else if (kpy > 17000) out.push({ tone: 'warn', text: `Yılına göre çok yol (${Math.round(kpy / 1000)} bin km/yıl): alıcı motoru sorar.` });
  const fix = v.revealed.filter((d) => d.repairCost > 0);
  const perm = v.revealed.filter((d) => d.repairCost <= 0);
  if (fix.length) out.push({ tone: 'info', text: `Bilinen kusur tamir edilebilir: ${fix.length} iş, sanayide ≈ ${money(fix.reduce((a, d) => a + d.repairCost, 0))}.` });
  if (perm.length) out.push({ tone: 'warn', text: `Kalıcı iz: ${perm.map((d) => d.label.toLowerCase()).join(', ')}. Fiyata yansımalı.` });
  if (!v.expertiseDone) out.push({ tone: v.revealed.length ? 'info' : 'warn', text: v.story && !v.revealed.length ? 'Hikâye fazla temiz: ekspertiz hem içini gösterir hem pazarlıkta koz olur.' : 'Ekspertizsiz aldığın araç sürpriz çıkarabilir.' });
  if (o.expiresDay <= s.day) out.push({ tone: 'warn', text: 'İlan bugün kalkıyor.' });
  if (v.nadir) out.push({ tone: 'good', text: 'Nadir model: koleksiyonuna girer, meraklısı fazla öder.' });
  return out.slice(0, 5);
}
