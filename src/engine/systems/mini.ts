/**
 * Futbol mini oyunları: her biri ekonomiye bağlı kısa beceri anları.
 * Penaltı gecesi (Cuma akşamı): giriş ücreti + kantin + memnuniyet.
 * Frikik videosu (haftada bir, gündüz): sosyal medya → 3 gün saha talebi, galeriye alıcı.
 * Hakem düdüğü (sahada kavga çıkınca): doğru kararlar → memnuniyet ve güven.
 * Top sektirme (futbol okulu varsa, hafta sonu): tanıtım → okula fazladan öğrenci.
 * Skoru arayüz hesaplar; motor sınırlar ve ödülü yazar.
 */
import { money } from '../format';
import { addCash, adjSat, adjTrust, log, weekday } from '../helpers';
import type { GameState } from '../types';
import { gainXp, rankIndex } from './career';
import { season } from './finance';
import { lv } from './tesis';

export type MiniId = 'penalti' | 'frikik' | 'hakem' | 'sektirme';
export interface MiniDef { id: MiniId; title: string; max: number; when: string }
export const MINI: Record<MiniId, MiniDef> = {
  penalti: { id: 'penalti', title: 'Penaltı gecesi', max: 5, when: 'Cuma 20:00–23:30' },
  frikik: { id: 'frikik', title: 'Frikik videosu', max: 3, when: 'Haftada bir, 10:00–18:00' },
  hakem: { id: 'hakem', title: 'Hakem düdüğü', max: 6, when: 'Sahada kavga çıkınca' },
  sektirme: { id: 'sektirme', title: 'Okul tanıtımı', max: 40, when: 'Futbol okulu varsa, hafta sonu 10:00–14:00' },
};

export function mini(s: GameState) {
  s.mini ??= { last: {} };
  return s.mini;
}

/** Frikik videosunun saha talebine etkisi */
export const miniDemandMul = (s: GameState) => ((s.mini?.buzzUntil ?? 0) >= s.day ? s.mini!.buzzMul ?? 1 : 1);
/** Tanıtımla gelen fazladan okul öğrencisi */
export const okulBonus = (s: GameState) => ((s.mini?.okulUntil ?? 0) >= s.day ? s.mini!.okulBonus ?? 0 : 0);
/** Kavga kartından "düdüğü al" seçildi */
export function callReferee(s: GameState) {
  mini(s).hakemDay = s.day;
}
const lastOf = (s: GameState, id: MiniId) => s.mini?.last[id] ?? -99;

/** Penaltı gecesine gelen genç sayısı: memnuniyet ve ünle büyür */
export const penaltiGuests = (s: GameState) => Math.round(8 + s.satisfaction / 8 + Math.min(6, rankIndex(s) * 1.5));
export const penaltiFee = (s: GameState) => Math.round((200 * (1 + 0.15 * (Math.min(8, season(s)) - 1))) / 10) * 10;
export const PENALTI_PRIZE = 1500;

/** Oynanabilir mi; değilse neden */
export function canMini(s: GameState, id: MiniId): string | null {
  if (s.phase !== 'playing' || s.activeEvent || s.negotiation) return 'Şu an olmaz';
  if (id === 'penalti') {
    if (weekday(s.day) !== 4) return 'Yalnız Cuma akşamı';
    if (s.minute < 20 * 60 || s.minute > 23 * 60 + 30) return 'Cuma 20:00–23:30';
    if (lastOf(s, id) === s.day) return 'Bu Cuma oynandı';
  }
  if (id === 'frikik') {
    if (s.day < 2) return 'Yarından itibaren';
    if (s.day - lastOf(s, id) < 7) return `${7 - (s.day - lastOf(s, id))} gün sonra`;
    if (s.minute < 10 * 60 || s.minute > 18 * 60) return '10:00–18:00 arası';
  }
  if (id === 'hakem') {
    if (s.mini?.hakemDay !== s.day || lastOf(s, id) === s.day) return 'Sahada kavga yok';
  }
  if (id === 'sektirme') {
    if (lv(s, 'okul') < 1) return 'Önce futbol okulu kur';
    if (weekday(s.day) < 5) return 'Hafta sonu';
    if (s.minute < 10 * 60 || s.minute > 14 * 60) return '10:00–14:00 arası';
    if (s.day - lastOf(s, id) < 6) return 'Bu hafta yapıldı';
  }
  return null;
}

/** Oyun bitti: skoru motora yaz, ödülü ver. Dönen değer kasaya giren net */
export function playMini(s: GameState, id: MiniId, score: number): number {
  const m = mini(s);
  m.last[id] = s.day;
  const sc = Math.max(0, Math.min(MINI[id].max, Math.floor(score)));
  if (id === 'penalti') {
    const guests = penaltiGuests(s);
    const gate = guests * penaltiFee(s);
    const kantin = sc * 400 + guests * 60;
    const net = gate + kantin - PENALTI_PRIZE;
    addCash(s, gate, 'saha', `Penaltı gecesi · ${guests} kişi giriş`);
    addCash(s, kantin, 'kantin', 'Penaltı gecesi kantini');
    addCash(s, -PENALTI_PRIZE, 'diger', 'Penaltı gecesi ödülü');
    adjSat(s, sc * 0.6);
    if (sc === 5) adjTrust(s, 1);
    gainXp(s, 6 + sc * 3);
    log(s, `Penaltı gecesi: ${guests} kişi geldi, sen ${sc}/5 attın. ${sc >= 4 ? 'Mahalle seni konuşuyor! ' : ''}Net ${money(net)}.`, sc >= 3 ? 'good' : 'info');
    return net;
  }
  if (id === 'frikik') {
    const mul = 1 + 0.07 * sc;
    m.buzzUntil = s.day + 2;
    m.buzzMul = mul;
    if (sc >= 2 && s.rhythm) s.rhythm.boostUntil = Math.max(s.rhythm.boostUntil ?? 0, s.day + 1);
    adjSat(s, sc * 0.5);
    gainXp(s, 4 + sc * 4);
    const views = Math.round((300 + sc * sc * 900) * (0.8 + s.satisfaction / 200));
    log(s, sc ? `Frikik videon ${views.toLocaleString('tr-TR')} kez izlendi (${sc}/3 gol)! Üç gün saha talebi %${Math.round((mul - 1) * 100)} fazla${sc >= 2 ? ', yarın galeriye de alıcı uğrar' : ''}.` : 'Frikikler barajdan döndü; video 200 kişiye ancak ulaştı.', sc ? 'good' : 'info');
    return 0;
  }
  if (id === 'hakem') {
    if (sc >= 5) { adjSat(s, 3); adjTrust(s, 2); log(s, `Düdük sendeydi, ${sc}/6 doğru karar: maç tatlıya bağlandı, iki takım tokalaştı.`, 'good'); }
    else if (sc >= 3) { adjSat(s, 1); log(s, `Hakemlik idare etti (${sc}/6). Söylenen oldu ama maç bitti.`, 'info'); }
    else { adjSat(s, -3); adjTrust(s, -1); log(s, `Hakemlikte batırdın (${sc}/6): "Sahibi de taraf tutuyor" dediler.`, 'bad'); }
    gainXp(s, 3 + sc * 2);
    return 0;
  }
  if (id === 'sektirme') {
    const kids = Math.min(6, Math.floor(sc / 6));
    m.okulBonus = kids;
    m.okulUntil = s.day + 7;
    adjSat(s, Math.min(2, sc / 15));
    gainXp(s, 4 + Math.floor(sc / 4));
    log(s, kids ? `Tanıtımda topu ${sc} kez sektirdin, veliler alkışladı: bu hafta okula ${kids} çocuk fazla gelir.` : `Topu ${sc} kez sektirebildin; veliler pek etkilenmedi.`, kids ? 'good' : 'info');
    return 0;
  }
  return 0;
}
