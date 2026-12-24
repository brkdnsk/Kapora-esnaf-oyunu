/**
 * Otomatik bakım: açıksa her sabah yıpranan tesislere bakım yapılır. Zaman harcamaz ama
 * %15 daha pahalıdır; elle bakım hep daha ucuz kalır. Yakın senedin parasına dokunmaz.
 */
import { MAINTENANCE } from '../constants';
import { money } from '../format';
import { addCash, clamp, log } from '../helpers';
import type { FacilityKey, GameState } from '../types';
import { openNotes } from './finance';
import { maintAllCost, maintainExtras } from './tesis';

export const OTO_ZAM = 1.15;
/** Bu durumun altına düşen tesise bakım yapılır */
export const OTO_ESIK = 55;
const KEYS: FacilityKey[] = ['zemin', 'soyunma', 'isik', 'kantin'];

export const otoCost = (k: FacilityKey) => Math.round((MAINTENANCE[k].cost * OTO_ZAM) / 50) * 50;
/** İki gün içindeki senetler ayrıldıktan sonra bakıma kalan para */
const spare = (s: GameState) => s.cash - 3000 - openNotes(s, 'borc').filter((n) => n.dueDay <= s.day + 1).reduce((a, n) => a + n.amount, 0);

export function setOto(s: GameState, on: boolean) {
  s.autoMaint = on;
  log(s, on ? 'Otomatik bakım açık: yıpranan tesisler sabahları bakıma girer (%15 pahalı, vakit almaz).' : 'Otomatik bakım kapandı.', 'info');
}

export function otoMorning(s: GameState) {
  if (!s.autoMaint) return;
  let spent = 0, short = false;
  for (const k of KEYS) {
    const f = s.pitch.facilities[k];
    if (f.condition >= OTO_ESIK) continue;
    const c = otoCost(k);
    if (spare(s) < c) { short = true; continue; }
    addCash(s, -c, 'bakim', `Otomatik bakım: ${MAINTENANCE[k].label}`);
    f.condition = clamp(f.condition + MAINTENANCE[k].gain, 0, 100);
    spent += c;
  }
  const xs = Object.values(s.pitch.extras ?? {});
  if (xs.some((f) => f && f.condition < OTO_ESIK)) {
    const c = maintAllCost(s);
    if (c && spare(s) >= c) { maintainExtras(s); spent += c; } else if (c) short = true;
  }
  if (spent) log(s, `Otomatik bakım yapıldı: ${money(spent)}.`, 'info');
  if (short) log(s, 'Otomatik bakım yapılamadı: para yakın senede ayrıldı.', 'warn');
}

const AD: Record<FacilityKey, string> = { zemin: 'Zemin', isik: 'Aydınlatma', soyunma: 'Soyunma odası', kantin: 'Kantin' };
export interface Kacan { text: string; sub: string; fix?: 'bakim' }
/** Gün sonunda "bugün kaçırdıkların": en çok üç satır, önem sırasıyla */
export function kacanlar(s: GameState): Kacan[] {
  const out: Kacan[] = [];
  const worn = KEYS.filter((k) => s.pitch.facilities[k].condition < 45).sort((a, b) => s.pitch.facilities[a].condition - s.pitch.facilities[b].condition);
  if (worn.length) {
    const k = worn[0];
    out.push({
      text: `${AD[k]} bakımsız: %${Math.round(s.pitch.facilities[k].condition)}`,
      sub: k === 'zemin' ? 'Sakatlık çıkar, takımlar gelmez.' : k === 'kantin' ? 'Kantin cirosu düşer.' : 'Memnuniyet düşer.',
      fix: s.autoMaint ? undefined : 'bakim',
    });
  }
  const unlisted = s.gallery.vehicles.filter((v) => v.status === 'stokta' && !v.listPrice).length;
  if (unlisted && s.day >= 3) out.push({ text: `${unlisted} araç ilansız duruyor`, sub: 'Galeride fiyat yaz: ilansız araca alıcı gelmez.' });
  const empty = s.pitch.slots.filter((x) => x.hour >= 19 && x.status === 'bos').length;
  if (empty >= 2) out.push({ text: `${empty} akşam saati boş geçti`, sub: s.pitch.basePrice > 2900 ? 'Saat ücretini biraz indirmeyi dene.' : 'Bakım ve memnuniyet arttıkça dolar.' });
  return out.slice(0, 3);
}
