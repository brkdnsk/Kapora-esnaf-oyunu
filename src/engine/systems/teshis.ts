/**
 * Gün sonu teşhisi: net durum düştüyse "neden" ve "ne yapmalı" (en çok iki satır).
 * Kapanıştan önce bir anlık görüntü alınır (yağmur bayrağı, boş akşam saatleri kapanışta sıfırlanıyor).
 */
import { hourLabel, moneyShort } from '../format';
import type { DayReport, GameState } from '../types';
import { payroll, staffOf } from './staff';

export interface DaySnap {
  rain: boolean;
  emptyEvening: number[];
  played: number;
  zemin: number;
  soyunma: number;
}

export function snap(s: GameState): DaySnap {
  const f = s.pitch.facilities;
  return {
    rain: s.pitch.rainTonight,
    emptyEvening: s.pitch.slots.filter((x) => x.hour >= 19 && x.hour <= 22 && (x.status === 'bos' || x.status === 'iptal')).map((x) => x.hour),
    played: s.pitch.slots.filter((x) => x.status === 'oynandi').length,
    zemin: f.zemin.condition,
    soyunma: f.soyunma.condition,
  };
}

export function why(s: GameState, r: DayReport, d: DaySnap): string[] {
  const delta = r.endNet !== undefined && r.startNet !== undefined ? r.endNet - r.startNet : r.net;
  if (delta >= 0) return [];
  const out: string[] = [];
  const exp = r.expense;
  const inc = r.income;
  const top = (Object.entries(exp) as [string, number][]).sort((a, b) => b[1] - a[1])[0];

  if (d.rain && d.emptyEvening.length >= 2) out.push('Yağmur maçları iptal ettirdi; bu senin hatan değil. Kapora isteyen takım iptalde parasını yakar.');
  if (top && top[0] === 'senet' && top[1] > -delta * 0.5) out.push(`Bugün ${moneyShort(top[1])} senet ödendi. Kasa düştü ama borç da azaldı.`);
  if ((exp.hayat ?? 0) >= -delta * 0.5 && (exp.hayat ?? 0) >= 3000) out.push(`Düşüşün büyük kısmı ev masrafı (${moneyShort(exp.hayat ?? 0)}).`);
  if (d.emptyEvening.length >= 2 && !d.rain) {
    const hrs = d.emptyEvening.map(hourLabel).join(', ');
    out.push(s.pitch.basePrice > 2900
      ? `Akşam ${hrs} boş kaldı. Saat ücreti ${moneyShort(s.pitch.basePrice)}; biraz indirirsen dolar.`
      : s.satisfaction < 45
        ? `Akşam ${hrs} boş kaldı. Memnuniyet düşük (${Math.round(s.satisfaction)}), takımlar başka sahaya gidiyor.`
        : `Akşam ${hrs} boş kaldı. Rezervasyonu "kapora iste" yaptıysan bazıları vazgeçiyor olabilir.`);
  }
  if (!staffOf(s, 'sahaci')) out.push('Sahacı yok: saha neredeyse iki kat hızlı yıpranıyor, kantin üçte bir ciroda.');
  if (d.zemin < 40) out.push(`Zemin %${Math.round(d.zemin)}: oyuncular memnun değil, sakatlık riski var. Bakım yaptır.`);
  else if (d.soyunma < 35) out.push(`Soyunma odası %${Math.round(d.soyunma)}: memnuniyeti aşağı çekiyor.`);
  const wages = payroll(s);
  const pitchIncome = (inc.saha ?? 0) + (inc.kantin ?? 0);
  if (wages > 0 && wages > pitchIncome * 0.6 && (exp.maas ?? 0) > 0) out.push(`Maaşlar (${moneyShort(wages)}) sahanın getirdiğinin yarısını geçiyor.`);
  if ((exp.fatura ?? 0) > pitchIncome * 0.3 && !s.pitch.led && (exp.fatura ?? 0) > 1500) out.push(`Elektrik ${moneyShort(exp.fatura ?? 0)}. LED dönüşümü aydınlatmayı ucuzlatır.`);
  const waiting = s.gallery.vehicles.filter((v) => v.status === 'stokta' && v.daysInStock >= 6);
  if (waiting.length) out.push(`Galeride ${waiting.length} araç en az 6 gündür bekliyor; bekleyen araç değer kaybeder, fiyatı gözden geçir.`);
  if (!out.length && top) out.push(`En büyük gider: ${TOP_LABEL[top[0]] ?? top[0]} (${moneyShort(top[1])}).`);
  return out.slice(0, 2);
}

const TOP_LABEL: Record<string, string> = {
  maas: 'maaşlar', kira: 'kira', fatura: 'fatura', tamir: 'tamir', bakim: 'bakım', yatirim_tesis: 'tesis yatırımı', arac: 'araç alımı',
  hayat: 'ev masrafı', ceza: 'ceza', sube: 'şubeler', kulup: 'kulüp', isletme: 'işletmeler', borsa: 'borsa', altin: 'altın', diger: 'diğer',
};
