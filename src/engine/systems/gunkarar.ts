/**
 * Günün kararı: sabah tek bir önemli soru gelir, sonucu ertesi sabah aynı kartın tepesinde açıklanır.
 * Seçimler hash ile yapılır; oyunun RNG akışı değişmez.
 */
import { addCash, adjSat, adjTrust, clamp, log, queueEvent } from '../helpers';
import { money } from '../format';
import type { GameState } from '../types';
import { adjHuzur } from './life';
import { dayanakDeger, ihtimal, KARARLAR, KARAR_BY_ID, type Dayanak, type Karar, type KFx, type KOpt } from '../content/kararlar';

export interface KararSonuc { title: string; label: string; text: string; tone: 'good' | 'bad' | 'info'; delta: string }

/** Aynı karar en az bu kadar gün sonra tekrar gelir */
export const KARAR_ARA = 16;
/** İlk gün tur bitsin diye karar bu saatte gelir */
export const ILK_KARAR_SAAT = 10;

const hash = (a: number, b: number) => {
  let x = (a ^ 0x5bd1e995) + Math.imul(b, 0x9e3779b1);
  x = Math.imul(x ^ (x >>> 15), 0x45d9f3b);
  x = Math.imul(x ^ (x >>> 16), 0x45d9f3b);
  return ((x ^ (x >>> 16)) >>> 0) / 4294967296;
};

/** İş büyüdükçe rakamlar da büyür */
const olcek = (s: GameState) => Math.min(3, 1 + 0.25 * ((s.season ?? 1) - 1));
export const tutar = (s: GameState, v: number) => Math.round((v * olcek(s)) / 50) * 50;

const DAYANAK_AD: Record<Dayanak, string> = { memnuniyet: 'memnuniyet', guven: 'güven', zemin: 'zemin', kantin: 'kantin', kalite: 'saha kalitesi', sans: '' };
const ihtimalAd = (p: number) => (p >= 0.65 ? 'ihtimal yüksek' : p >= 0.45 ? 'yarı yarıya' : 'ihtimal düşük');

export function ipucu(s: GameState, o: KOpt): string {
  const parts = [o.h];
  if (o.p && o.bad) {
    const d = DAYANAK_AD[o.p[0]];
    parts.push(`${ihtimalAd(ihtimal(s, o))}${d ? ` (${d} ${dayanakDeger(s, o.p[0])})` : ''}`);
  }
  return parts.join(' · ');
}

/** Bugünün kararı: görülmeyenler önce; ilk günler elle sıralı */
export function secKarar(s: GameState): Karar | null {
  const seen = s.karar?.seen ?? {};
  if ((s.season ?? 1) === 1 && !s.district) {
    const ilk = ({ 1: 'deneme', 2: 'erken_bilet', 3: 'vitrin' } as Record<number, string>)[s.day];
    if (ilk && !seen[ilk]) return KARAR_BY_ID[ilk];
  }
  const ok = KARARLAR.filter((k) => s.day >= (k.min ?? 1) && (!k.can || k.can(s)) && (seen[k.id] === undefined || s.day - seen[k.id] >= KARAR_ARA));
  if (!ok.length) return null;
  const fresh = ok.filter((k) => seen[k.id] === undefined);
  const list = fresh.length ? fresh : ok;
  return list[Math.floor(hash(s.seed, s.day) * list.length)];
}

export function sorKarar(s: GameState, sonuc?: KararSonuc) {
  const k = secKarar(s);
  if (!k) return false;
  s.karar ??= { seen: {} };
  s.karar.seen[k.id] = s.day;
  queueEvent(s, 'gunun_karari', { id: k.id, ...(sonuc ? { sonuc } : {}) });
  return true;
}

/** Oyuncu seçti: masraf hemen çıkar, sonuç yarın sabaha kalır */
export function kararVer(s: GameState, id: string, i: number) {
  const k = KARAR_BY_ID[id];
  const o = k.opts[i];
  s.karar ??= { seen: {} };
  if (o.cost) addCash(s, -tutar(s, o.cost), 'diger', k.title);
  const tuttu = !o.bad || hash(s.seed ^ (i * 7919), s.day * 31 + 7) < ihtimal(s, o);
  s.karar.bekleyen = { id, i, day: s.day, tuttu };
  log(s, `Kararın: ${o.l}. Sonucu yarın sabah belli olur.`, 'info');
}

function deltaText(s: GameState, fx: KFx) {
  const p: string[] = [];
  const sg = (n: number) => `${n > 0 ? '+' : '−'}${Math.abs(n)}`;
  if (fx.cash) p.push(`${fx.cash > 0 ? '+' : '−'}${money(tutar(s, Math.abs(fx.cash)))}`);
  if (fx.trust) p.push(`Güven ${sg(fx.trust)}`);
  if (fx.sat) p.push(`Memnuniyet ${sg(fx.sat)}`);
  if (fx.huzur) p.push(`Huzur ${sg(fx.huzur)}`);
  if (fx.zemin) p.push(`Zemin ${sg(fx.zemin)}`);
  if (fx.kantin) p.push(`Kantin ${fx.kantin} gün canlı`);
  return p.join(' · ');
}

/** Dünkü kararın sonucunu uygula */
export function sonuclandir(s: GameState): KararSonuc | null {
  const b = s.karar?.bekleyen;
  if (!b) return null;
  delete s.karar!.bekleyen;
  const k = KARAR_BY_ID[b.id];
  const o = k?.opts[b.i];
  if (!o) return null;
  const [text, fx] = b.tuttu ? o.ok : o.bad ?? o.ok;
  if (fx.cash) addCash(s, Math.sign(fx.cash) * tutar(s, Math.abs(fx.cash)), fx.cash > 0 ? 'yan_gelir' : 'diger', k.title);
  if (fx.trust) adjTrust(s, fx.trust);
  if (fx.sat) adjSat(s, fx.sat);
  if (fx.huzur) adjHuzur(s, fx.huzur, k.title);
  if (fx.zemin) s.pitch.facilities.zemin.condition = clamp(s.pitch.facilities.zemin.condition + fx.zemin, 0, 100);
  if (fx.kantin) s.pitch.kantinBoostDays = Math.max(s.pitch.kantinBoostDays, fx.kantin);
  const score = (fx.cash ?? 0) / 500 + (fx.trust ?? 0) + (fx.sat ?? 0) + (fx.huzur ?? 0) / 2 + (fx.zemin ?? 0) / 3 + (fx.kantin ?? 0) - (o.cost ?? 0) / 500;
  const tone = !b.tuttu || score < 0 ? 'bad' : score > 0 ? 'good' : 'info';
  const delta = deltaText(s, fx);
  log(s, `Dünkü karar (${k.title}): ${text}${delta ? ` ${delta}` : ''}`, tone === 'bad' ? 'warn' : tone);
  return { title: k.title, label: o.l, text, tone, delta };
}

/** Sabah: önce dünün sonucu, aynı kartta bugünün sorusu */
export function kararMorning(s: GameState) {
  const r = sonuclandir(s);
  if (!sorKarar(s, r ?? undefined) && r) queueEvent(s, 'karar_sonucu', { sonuc: r });
}

/** İlk gün: tur ve ilk hamleler bitince */
export function kararHourly(s: GameState, H: number) {
  if (s.day === 1 && H === ILK_KARAR_SAAT && !s.karar) sorKarar(s);
}
