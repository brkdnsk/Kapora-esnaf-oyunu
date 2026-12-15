/**
 * Transfer pazarlık masası: oyuncunun menajeriyle tur tur pazarlık.
 * - Menajer piyasa değerinin biraz üstüyle açar; gizli bir tabanı vardır.
 * - Oyuncunun kulübe ilgisi (lig, tribün, taraftar, forma şansı) tabanı ve sabrı belirler.
 * - Çok düşük teklif sabrı iki birden düşürür; sabır biterse oyuncu masadan kalkar ve pazardan gider.
 * - İki koz: "ilk 11 sözü" (forma şansı varsa) ve menajere hediye (sabır +1).
 */
import { money } from '../format';
import { addCash, clamp, log } from '../helpers';
import { pick, rand } from '../rng';
import type { Club, GameState, Player, TransferNeg } from '../types';
import { ek } from '../tr';
import { lineupSlots, powerAt } from './kadro';
import { ensureNumbers, transferFee } from './kulup';
import { lv } from './tesis';

export const GIFT_COST = 750;
const round500 = (n: number) => Math.max(500, Math.round(n / 500) * 500);

/** Mevkisinde yerini alacağı oyuncu: o hattın en zayıfı (boş yuva varsa p: null) */
export const rivalFor = (c: Club, p: Player) => lineupSlots(c).filter((x) => x.pos === p.pos).sort((a, b) => (a.p ? powerAt(a.p, a.pos) : 0) - (b.p ? powerAt(b.p, b.pos) : 0))[0];
/** Bu oyuncu ilk 11'e girerse kaç güç ekler (0: girmez) */
export function upgradeFor(c: Club, p: Player) {
  const r = rivalFor(c, p);
  return Math.max(0, p.power - (r?.p ? powerAt(r.p, r.pos) : 0));
}

/** Oyuncunun kulübe ilgisi 0..1 */
export function interest(s: GameState, c: Club, p: Player) {
  let v = 0.45;
  v += (c.tier - 1) * 0.06;
  v += lv(s, 'tribun') * 0.05;
  if (upgradeFor(c, p) > 0) v += 0.12; // forma şansı
  if (p.age >= 30) v += 0.08; // tecrübeli oyuncu son durağını arar
  if (p.age <= 21) v -= 0.05;
  const pos = [...c.table].sort((a, b) => b.pts - a.pts).findIndex((t) => t.me);
  if (pos >= 0 && pos <= 1) v += 0.06;
  return clamp(v, 0.15, 0.95);
}
export const interestLabel = (v: number) => (v >= 0.7 ? 'Çok istekli' : v >= 0.52 ? 'İlgili' : v >= 0.38 ? 'Kararsız' : 'Soğuk');

export const neg = (s: GameState) => s.club?.neg;
export const negPlayer = (s: GameState) => {
  const n = s.club?.neg;
  return n ? s.club!.market.find((p) => p.id === n.id) : undefined;
};

export function canStart(s: GameState, id: string): string | null {
  const c = s.club;
  const p = c?.market.find((x) => x.id === id);
  if (!c || !p) return 'Oyuncu yok';
  if (p.loanFee) return 'Kiralıkta pazarlık olmaz';
  if (c.players.length >= 18) return 'Kadro dolu (18)';
  return null;
}

const OPEN = [
  (p: Player, ask: number) => `Menajer: "${p.name.split(' ')[0]} için ${money(ask)} istiyoruz. Başka kulüpler de arıyor, haberiniz olsun."`,
  (p: Player, ask: number) => `Menajer çayını karıştırdı: "Benim çocuk bu ligin en iyisi. ${money(ask)}, pazarlık payı az."`,
  (p: Player, ask: number) => `Menajer telefonu masaya koydu: "${money(ask)} derseniz bugün imza atar."`,
];

export function start(s: GameState, id: string) {
  const c = s.club!;
  const p = c.market.find((x) => x.id === id)!;
  const fee = transferFee(p);
  const i = interest(s, c, p);
  const ask = round500(fee * (1.12 - i * 0.12 + rand(s) * 0.06));
  const floor = round500(fee * (0.9 - i * 0.22 + rand(s) * 0.05));
  const pat = i >= 0.6 ? 5 : i >= 0.4 ? 4 : 3;
  c.neg = { id, ask, floor: Math.min(floor, ask - 500), patience: pat, maxPatience: pat, round: 0, lines: [{ me: false, text: pick(s, OPEN)(p, ask), amount: ask }] };
}

function sign(s: GameState, n: TransferNeg, fee: number) {
  const c = s.club!;
  const p = c.market.find((x) => x.id === n.id)!;
  addCash(s, -fee, 'kulup', `Transfer: ${p.name}`);
  c.market = c.market.filter((x) => x.id !== p.id);
  p.mood = n.promised ? 90 : 80;
  p.since = s.day;
  p.paid = fee;
  c.players.push(p);
  ensureNumbers(c);
  n.done = 'imza';
  n.paid = fee;
  log(s, `${p.name} (${p.pos}, güç ${p.power}) ${money(fee)} bonservisle ${ek(c.name, 'e')} imza attı.${fee < transferFee(p) ? ` Piyasa değerinden ${money(transferFee(p) - fee)} ucuza.` : ''}`, 'good');
}

function walk(s: GameState, n: TransferNeg, text: string) {
  const c = s.club!;
  const p = c.market.find((x) => x.id === n.id);
  n.lines.push({ me: false, text });
  n.done = 'kacti';
  if (p) {
    c.market = c.market.filter((x) => x.id !== p.id);
    log(s, `${p.name} pazarlıktan sıkıldı, başka kulübe gitti.`, 'warn');
  }
}

export function canOffer(s: GameState, amount: number): string | null {
  const n = s.club?.neg;
  if (!n || n.done) return 'Masa kapalı';
  if (amount < 500) return 'Teklif çok düşük';
  if (s.cash < amount) return 'Kasada bu kadar yok';
  return null;
}

/** Bir tur teklif */
export function offer(s: GameState, amount: number) {
  const n = s.club!.neg!;
  const p = negPlayer(s)!;
  amount = round500(amount);
  n.round++;
  n.lines.push({ me: true, text: `${money(amount)} veriyorum.`, amount });
  // istenen ya da üstü: anında imza
  if (amount >= n.ask) {
    n.lines.push({ me: false, text: 'Menajer elini uzattı: "Anlaştık, kalem nerede?"' });
    sign(s, n, amount);
    return;
  }
  const gap = n.ask - n.floor;
  if (amount >= n.floor) {
    // tabanın üstünde: ya kabul ya ortadan
    const mid = round500((amount + n.ask) / 2);
    if (mid - amount <= Math.max(500, transferFee(p) * 0.04) || n.patience <= 1) {
      n.lines.push({ me: false, text: pick(s, ['Menajer derin bir nefes aldı: "Tamam, sizin olsun. Ama bu aramızda kalsın."', 'Menajer güldü: "İnatçısınız. Peki, kabul."', '"Çocuk zaten burada oynamak istiyor. Anlaştık."']) });
      sign(s, n, amount);
      return;
    }
    n.ask = mid;
    n.patience--;
    n.lines.push({ me: false, text: pick(s, [`"Yaklaştık. ${money(mid)} olsun, bitirelim."`, `"Ortada buluşalım: ${money(mid)}."`, `"${money(mid)}. Bundan aşağısı ayıp olur."`]), amount: mid });
    return;
  }
  // tabanın altında
  const insult = amount < n.floor - gap * 0.9 || amount < n.floor * 0.8;
  n.patience -= insult ? 2 : 1;
  if (n.patience <= 0) {
    walk(s, n, insult ? 'Menajer ayağa kalktı: "Bizimle dalga mı geçiyorsunuz? Kolay gelsin."' : 'Menajer saatine baktı: "Anlaşamayacağız galiba. Başka kapılar var."');
    return;
  }
  const drop = round500(n.ask - (n.ask - n.floor) * (insult ? 0.1 : 0.3));
  n.ask = Math.max(n.floor + 500, drop);
  n.lines.push({
    me: false,
    text: insult ? pick(s, [`Menajer kaşlarını çattı: "Bu para mı? ${money(n.ask)} altı konuşulmaz."`, `"Şaka yapıyorsunuz herhalde. ${money(n.ask)}."`]) : pick(s, [`"Biraz daha yükselin. ${money(n.ask)} diyelim."`, `"O rakamla olmaz ama sizi kırmayalım: ${money(n.ask)}."`]),
    amount: n.ask,
  });
}

/** Menajerin son istediğini kabul et */
export function acceptAsk(s: GameState) {
  const n = s.club!.neg!;
  n.lines.push({ me: true, text: `Tamam, ${money(n.ask)}.`, amount: n.ask });
  n.lines.push({ me: false, text: '"Hayırlı olsun! Çocuk yarın antrenmanda."' });
  sign(s, n, n.ask);
}

export function canPromise(s: GameState): string | null {
  const n = s.club?.neg;
  const p = negPlayer(s);
  if (!n || !p || n.done) return 'Masa kapalı';
  if (n.promised) return 'Söz verildi';
  if (upgradeFor(s.club!, p) <= 0) return 'İlk 11\'e giremez';
  return null;
}
/** İlk 11 sözü: istek ve taban düşer */
export function promise(s: GameState) {
  const n = s.club!.neg!;
  n.promised = true;
  n.floor = round500(n.floor * 0.94);
  n.ask = Math.max(n.floor + 500, round500(n.ask * 0.95));
  n.lines.push({ me: true, text: 'Bu çocuk bizde ilk 11 oynar, söz.' });
  n.lines.push({ me: false, text: `Menajerin yüzü yumuşadı: "Forma garantiyse konuşuruz. ${money(n.ask)}."`, amount: n.ask });
}

export function canGift(s: GameState): string | null {
  const n = s.club?.neg;
  if (!n || n.done) return 'Masa kapalı';
  if (n.gifted) return 'Hediye verildi';
  if (s.cash < GIFT_COST) return 'Kasada yok';
  return null;
}
/** Menajere hediye: sabır +1 */
export function gift(s: GameState) {
  const n = s.club!.neg!;
  addCash(s, -GIFT_COST, 'kulup', 'Menajere hediye: baklava');
  n.gifted = true;
  n.patience = Math.min(n.maxPatience + 1, n.patience + 1);
  n.lines.push({ me: true, text: 'Buyurun, Antep\'ten taze baklava geldi.' });
  n.lines.push({ me: false, text: '"Eksik olmayın! Acelemiz yok, konuşalım."' });
}

export function leave(s: GameState) {
  const c = s.club;
  if (!c?.neg) return;
  if (!c.neg.done && c.neg.round > 0) {
    // masadan kalkarsan oyuncu biraz bozulur ama pazarda kalır
    log(s, 'Pazarlık yarıda kaldı.', 'info');
  }
  c.neg = undefined;
}
