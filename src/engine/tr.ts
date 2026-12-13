/**
 * Türkçe ek üretici. Ad, sayı ya da para tutarının sonuna ünlü uyumuna ve sertleşmeye
 * uygun eki kesme işaretiyle ekler: Onur → Onur'a, 86 → 86'ya, 4.200 ₺ → 4.200 ₺'ya,
 * 19:00 → 19:00'a, Sedan → Sedan'ın.
 */
export type Ek = 'e' | 'i' | 'in' | 'de' | 'den' | 'le' | 'lik';

const VOWELS = 'aeıioöuü';
const BACK = 'aıou';
const ROUND = 'ouöü';
const HARD = 'çfhkpsşt';
/** Son hecesi ince okunan alıntı sözcükler: Kemal'i, saati, gol'ü */
const FRONT: Record<string, string> = { kemal: 'e', cemal: 'e', celal: 'e', hilal: 'e', saat: 'e', hal: 'e', gol: 'ö', rol: 'ö', kontrol: 'ö', petrol: 'ö', alkol: 'ö' };
const ONES = ['', 'bir', 'iki', 'üç', 'dört', 'beş', 'altı', 'yedi', 'sekiz', 'dokuz'];
const TENS = ['', 'on', 'yirmi', 'otuz', 'kırk', 'elli', 'altmış', 'yetmiş', 'seksen', 'doksan'];

/** Sayının okunuşunun son kelimesi: 86 → altı, 40 → kırk, 1000 → bin */
export function numberTail(n: number): string {
  n = Math.abs(Math.round(n));
  if (n === 0) return 'sıfır';
  if (n % 10) return ONES[n % 10];
  if (n % 100) return TENS[(n % 100) / 10];
  if (n % 1000) return 'yüz';
  if (n % 1e6) return 'bin';
  if (n % 1e9) return 'milyon';
  return 'milyar';
}

/** Ekin uyacağı okunuş */
function spoken(word: string): string {
  const w = word.trim();
  if (/₺$/.test(w)) return 'lira';
  const hour = /(\d{1,2}):00$/.exec(w);
  if (hour) return numberTail(Number(hour[1]));
  const num = /(\d[\d.]*)(?:,\d+)?$/.exec(w);
  if (num) return numberTail(Number(num[1].replace(/\./g, '')));
  if (/%\d+$/.test(w)) return numberTail(Number(w.replace(/.*%/, '')));
  return w.toLocaleLowerCase('tr').replace(/[^a-zçğıöşüâîû]+$/u, '');
}

export function ekOnly(word: string, kind: Ek): string {
  const p = spoken(word).replace(/[âîû]/g, (c) => ({ â: 'a', î: 'i', û: 'u' })[c]!);
  const vs = [...p].filter((c) => VOWELS.includes(c));
  const lastWord = p.split(/\s+/).pop() ?? '';
  const lv = FRONT[lastWord] ?? vs[vs.length - 1] ?? 'e';
  const back = BACK.includes(lv);
  const round = ROUND.includes(lv);
  const last = p[p.length - 1] ?? '';
  const endsVowel = VOWELS.includes(last);
  const a = back ? 'a' : 'e';
  const i = back ? (round ? 'u' : 'ı') : round ? 'ü' : 'i';
  switch (kind) {
    case 'e': return (endsVowel ? 'y' : '') + a;
    case 'i': return (endsVowel ? 'y' : '') + i;
    case 'in': return endsVowel ? `n${i}n` : `${i}n`;
    case 'de': return (HARD.includes(last) ? 't' : 'd') + a;
    case 'den': return (HARD.includes(last) ? 't' : 'd') + a + 'n';
    case 'le': return (endsVowel ? 'yl' : 'l') + a;
    case 'lik': return 'l' + i + 'k';
  }
}

/** Kelime + kesme işareti + ek */
export const ek = (word: string | number, kind: Ek) => `${word}'${ekOnly(String(word), kind)}`;
