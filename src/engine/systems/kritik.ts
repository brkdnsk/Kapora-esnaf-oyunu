/**
 * Maç içi kararlar.
 * - Kritik an: maç başına 2-3 kez top bizim oyuncudadır (hücum) ya da rakip üstümüze gelir (savunma).
 *   Durumu okuyup doğru seçeneği seçen daha çok gol atar / daha az yer. Seçilmezse varsayılan oynanır.
 *   Hücumda çalım penaltı ya da frikik doğurabilir: penaltı var olan penaltı akışına, frikik tek vuruşluk frikiğe bağlanır.
 * - Devre arası konuşması: skora ve takım moraline göre işe yarar ya da ters teper.
 * Bu sistem yalnız kulüp maçlarında rand(s) kullanır; kulüpsüz oyunun (bot) RNG akışı değişmez.
 */
import { clamp } from '../helpers';
import { pick, rand, randInt } from '../rng';
import type { Club, GameState, HalfTalk, KritikAn, LiveMatch, Player } from '../types';
import { powerAt } from './kadro';
import { add, coachFix, ensureLive, onPitch, oppPower, queueLive, resume, sendOff } from './mac';

/** Kritik an olan maçta düz akıştaki gol beklentisi bu kadarla çarpılır (anlar golü kendisi üretir) */
export const AN_DAMPEN = 0.82;
/** Karar süresi (saniye, arayüz) */
export const AN_SECONDS = 8;
export const FK_SECONDS = 9;

export type AnSide = 'hucum' | 'savunma';
/** Durumlar: metin, doğru seçenek */
export const SITS: Record<AnSide, Record<string, { text: (n: string) => string; best: number }>> = {
  hucum: {
    birebir: { text: (n) => `${n} savunmanın arkasına sarktı, kaleciyle karşı karşıya!`, best: 0 },
    kalabalik: { text: (n) => `${n} ceza sahası önünde, önü kalabalık; sağda bir arkadaşı bomboş.`, best: 1 },
    kanat: { text: (n) => `${n} kanatta topla, önünde tek bir bek var, arkası açık.`, best: 2 },
  },
  savunma: {
    kontra: { text: (n) => `Rakip kontra atağa çıktı, ${n} orta sahada son adam!`, best: 0 },
    orta: { text: (n) => `Rakip kanattan ortaya hazırlanıyor, ${n} ceza sahasında.`, best: 1 },
    birebir: { text: (n) => `Rakip forvet ${n} ile kalecinin arasından sızdı, kaleye koşuyor!`, best: 2 },
  },
};
export const AN_CHOICES: Record<AnSide, { label: string; hint: string }[]> = {
  hucum: [
    { label: 'Şut', hint: 'Forvetin işi. Kaleciyle karşı karşıyaysa vur.' },
    { label: 'Pas', hint: 'Orta saha iyi verir. Boştaki arkadaşı gör.' },
    { label: 'Çalım', hint: 'Genç ve hızlı oyuncuya yakışır. Düşürülürse penaltı ya da frikik.' },
  ],
  savunma: [
    { label: 'Kayarak müdahale', hint: 'Son adamken kurtarır; geç kalırsa kart, ceza sahasında penaltı.' },
    { label: 'Pozisyon al', hint: 'Ortalarda yerini tutan kazanır. Risksiz.' },
    { label: 'Kaleciye bırak', hint: 'Birebirde kalecine güven.' },
  ],
};

const first = (p?: Player) => p?.name.split(' ')[0] ?? 'Bizimki';

/** Maç başında: 2-3 kritik an, en az biri hücum, biri savunma; ilk yarıda bir, gerisi ikinci yarıda */
export function planAnlar(s: GameState): NonNullable<LiveMatch['anlar']> {
  const n = rand(s) < 0.5 ? 2 : 3;
  const sides: AnSide[] = rand(s) < 0.5 ? ['hucum', 'savunma', 'hucum'] : ['savunma', 'hucum', 'savunma'];
  const mins = [randInt(s, 12, 40), randInt(s, 52, 68), randInt(s, 72, 86)];
  if (n === 2) mins.splice(1, 1);
  return mins.map((min, i) => ({ min, side: sides[i] }));
}

/** Pozisyondaki oyuncu: hücumda forvet ağırlıklı, savunmada defans ağırlıklı */
function chooseWho(s: GameState, c: Club, L: LiveMatch, side: AnSide) {
  const on = onPitch(c, L).filter((x) => x.pos !== 'K');
  const pref = side === 'hucum' ? ['F', 'F', 'O'] : ['D', 'D', 'O'];
  const want = pref[Math.floor(rand(s) * pref.length)];
  const pool = on.filter((x) => x.pos === want);
  const any = pool.length ? pool : on;
  return any.length ? any[Math.floor(rand(s) * any.length)] : undefined;
}

/** Maç bu dakikada durur, karar kartı açılır. Sahada kimse yoksa an atlanır. */
export function startAn(s: GameState, c: Club, L: ReturnType<typeof ensureLive>, min: number, side: AnSide): boolean {
  const x = chooseWho(s, c, L, side);
  if (!x) return false;
  const sits = Object.keys(SITS[side]);
  const sit = sits[Math.floor(rand(s) * sits.length)];
  // varsayılan: oyuncunun içgüdüsü (forvet vurur, diğerleri pas verir), savunmada yerini tutar
  const def = side === 'hucum' ? (x.pos === 'F' ? 0 : 1) : 1;
  L.an = { min, side, sit, who: x.p.id, def };
  L.phase = 'an';
  add(L, min, 'an', side === 'hucum', side === 'hucum' ? `Kritik an: top ${first(x.p)} ayağında.` : `Kritik an: rakip atakta, ${first(x.p)} karşılıyor.`, first(x.p));
  queueLive(s, 'kulup_an', { side, sit, name: first(x.p), min });
  return true;
}

/** Seçeneğin başarı ihtimali (test ve ipucu için dışarı açık) */
export function anChance(s: GameState, c: Club, L: LiveMatch, an: KritikAn, choice: number) {
  const slot = L.xi?.find((v) => v.id === an.who);
  const p = c.players.find((q) => q.id === an.who);
  const pw = p ? powerAt(p, slot?.pos ?? p.pos) : 40;
  const op = oppPower(c, L);
  const right = SITS[an.side][an.sit]?.best === choice;
  if (an.side === 'hucum') {
    const pos = slot?.pos ?? p?.pos;
    const mod = choice === 0 ? (pos === 'F' ? 0.06 : pos === 'D' ? -0.08 : 0) : choice === 1 ? (pos === 'O' ? 0.06 : 0) : ((p?.age ?? 30) <= 25 ? 0.05 : -0.02) + (pos === 'F' ? 0.03 : 0);
    return clamp(0.24 + (pw - op) * 0.01 + mod + (right ? 0.18 : -0.06) + (L.adj?.att ?? 0) * 0.1, 0.06, 0.7);
  }
  const keeper = onPitch(c, L).find((v) => v.pos === 'K');
  const kp = keeper ? powerAt(keeper.p, 'K') : 25;
  const base = choice === 2 ? 0.52 + (kp - op) * 0.012 : 0.6 + (pw - op) * 0.01;
  return clamp(base + (right ? 0.15 : -0.1) - (L.adj?.def ?? 0) * 0.1, 0.25, 0.9);
}

/** Kritik an kararı. choice: 0/1/2 (hücum: şut/pas/çalım, savunma: kayarak/pozisyon/kaleci) */
export function resolveAn(s: GameState, choice: number) {
  const c = s.club!, L = ensureLive(c, c.live!);
  const an = L.an;
  if (!an) { resume(s, c, L); return; }
  const p = c.players.find((q) => q.id === an.who);
  const n = first(p), t = an.min;
  const ok = rand(s) < anChance(s, c, L, an, choice);
  an.pick = choice;
  if (an.side === 'hucum') {
    if (ok && choice === 2 && an.sit !== 'kalabalik' && rand(s) < 0.35) {
      // çalımı geçti, ceza sahasında düşürüldü: var olan penaltı akışı
      an.res = 'penalti';
      L.pen = { min: t, taker: penTaker(c, L) };
      L.phase = 'penalti';
      add(L, t, 'penalti', true, `${n} çalımı attı, ceza sahasında biçildi: PENALTI! ${L.pen.taker} topu aldı...`, n);
      queueLive(s, 'kulup_penalti', { taker: L.pen.taker });
      return;
    }
    if (!ok && choice === 2 && rand(s) < 0.4) {
      // çalımda yere indirildi, ceza sahası dışında frikik
      an.res = 'frikik';
      L.phase = 'frikik';
      const tk = penTaker(c, L);
      add(L, t, 'kenar', true, `${n} çalım atarken yere indirildi: tehlikeli bölgede frikik! Topun başında ${tk}.`, n);
      queueLive(s, 'kulup_frikik', { taker: tk, min: t });
      return;
    }
    if (ok) {
      an.res = 'gol';
      L.gf += 1;
      if (choice === 1) {
        const mate = onPitch(c, L).filter((v) => (v.pos === 'F' || v.pos === 'O') && v.id !== an.who);
        const m = mate.length ? first(mate[Math.floor(rand(s) * mate.length)].p) : n;
        add(L, t, 'gol', true, `${n} kafasını kaldırdı, ara pası verdi; ${m} tek dokunuşla ağlara gönderdi! GOL!`, m);
      } else add(L, t, 'gol', true, choice === 0 ? `${n} hiç düşünmeden vurdu: köşeye, GOOOL!` : `${n} beki çalımla geçti, kaleciyi de yatırdı: GOL!`, n);
    } else {
      an.res = 'kacti';
      add(L, t, 'kacti', true, choice === 0 ? pick(s, [`${n} vurdu, kaleci uzandı, kornere çeldi.`, `${n} çok sert vurdu, top tribüne gitti.`]) : choice === 1 ? `${n} pası verdi ama araya giren oldu, atak söndü.` : `${n} çalım atayım derken topu kaptırdı.`, n);
    }
    resume(s, c, L);
    return;
  }
  // savunma
  if (choice === 0) {
    // kayarak: kart riski, ceza sahasında penaltı riski
    const lastMan = an.sit === 'birebir';
    const card = rand(s);
    if (card < (lastMan ? 0.06 : 0.02)) {
      an.res = 'kart';
      sendOff(c, L, an.who, 2);
      add(L, t, 'kirmizi', true, `${n} son adamken arkadan kaydı: direkt kırmızı!`, n);
      coachFix(c, L);
    } else if (card < (lastMan ? 0.34 : 0.22)) {
      if (L.yellow.includes(an.who)) {
        sendOff(c, L, an.who, 1);
        add(L, t, 'kirmizi', true, `${n} geç kaldı, ikinci sarı! Kırmızıyla oyun dışı.`, n);
        coachFix(c, L);
      } else {
        L.yellow.push(an.who);
        add(L, t, 'kart', true, `${n} topa değil ayağa girdi, sarı kart.`, n);
      }
    }
  }
  if (ok) {
    an.res ??= 'kurtardi';
    add(L, t, 'kurtaris', true, choice === 0 ? `${n} kayarak topu söküp aldı, tribün ayakta!` : choice === 1 ? `${n} yerini bozmadı, ortayı kafayla uzaklaştırdı.` : 'Kalecimiz çıktı, birebirde topu kucakladı!', n);
  } else if (choice === 0 && an.sit !== 'kontra' && rand(s) < 0.45) {
    an.res = 'penalti';
    const goal = rand(s) < 0.75;
    if (goal) L.ga += 1;
    add(L, t, 'penalti', false, `${n} ceza sahasında kaydı, hakem beyaz noktayı gösterdi.`, n);
    add(L, t, goal ? 'gol' : 'kurtaris', goal ? false : true, goal ? 'Rakip penaltıyı soğukkanlı attı, gol.' : 'Kalecimiz penaltıyı kurtardı! İnanılmaz!');
  } else {
    an.res = 'yedik';
    L.ga += 1;
    add(L, t, 'gol', false, choice === 0 ? `${n} kaydı ama ıskaladı, rakip boş kaleye attı.` : choice === 1 ? 'Rakip araya koştu, kafayı vurdu: gol.' : 'Rakip forvet kalecimizi çalımlayıp golü attı.');
  }
  resume(s, c, L);
}

/** Penaltı ve frikiğin başında en iyi vuran: forvet ve orta sahalardan en güçlüsü */
function penTaker(c: Club, L: LiveMatch) {
  const on = onPitch(c, L);
  const pool = on.filter((v) => v.pos === 'F' || v.pos === 'O');
  const best = [...(pool.length ? pool : on)].sort((a, b) => b.p.power - a.p.power)[0];
  return first(best?.p);
}

/** Frikik: arayüz tek vuruşluk nişan-güç oyunundan kaliteyi gönderir. 0 tam isabet, 1 çerçeve, 2 ıska */
export function shootFreeKick(s: GameState, q: number) {
  const c = s.club!, L = ensureLive(c, c.live!);
  const t = L.an?.min ?? L.t ?? 0;
  const ctxTaker = (s.activeEvent?.ctx?.taker as string | undefined) ?? 'Bizimki';
  const op = oppPower(c, L);
  const tk = onPitch(c, L).find((v) => first(v.p) === ctxTaker);
  const pw = tk ? tk.p.power : 45;
  const p = q === 0 ? clamp(0.62 + (pw - op) * 0.006, 0.4, 0.8) : q === 1 ? 0.18 : 0.03;
  const goal = rand(s) < p;
  if (goal) L.gf += 1;
  if (L.an) L.an.res = goal ? 'gol' : 'kacti';
  add(L, t, goal ? 'gol' : 'kacti', true, goal ? `${ctxTaker} barajın üstünden kıvırdı, top doksana: GOL!` : q === 2 ? `${ctxTaker} vurdu, top baraja çarptı.` : `${ctxTaker} köşeye gönderdi, kaleci son anda uzandı.`, ctxTaker);
  resume(s, c, L);
}

// ── devre arası konuşması ──
export const TALKS: Record<HalfTalk, { label: string; hint: string }> = {
  bastir: { label: 'Bastırın!', hint: 'Gerideyken ateşler; öndeyken arkada boşluk bırakır.' },
  sakin: { label: 'Sakin olun', hint: 'Öndeyken skoru korur; gerideyken fazla uyutur.' },
  gurur: { label: 'Sizinle gurur duyuyorum', hint: 'Moral yükselir. İyi oynayan takıma iyi gelir.' },
  hayal: { label: 'Hayal kırıklığı', hint: 'Sert konuşma: gerideyken bazen işe yarar, öndeyken kırar.' },
};

export function setTalk(s: GameState, talk: HalfTalk | null) {
  const L = s.club?.live;
  if (!L) return;
  if (talk) L.talk = talk;
  else delete L.talk;
}

/** Takımın ortalama morali (sahadakiler) */
export const teamMood = (c: Club, L: LiveMatch) => {
  const on = onPitch(c, L);
  return on.length ? on.reduce((a, x) => a + x.p.mood, 0) / on.length : 60;
};

/**
 * Konuşmanın etkisi: L.adj'e eklenir (hücum, savunma, güç), sahadakilerin moraline yazılır.
 * d: skor farkı. Sert konuşmanın tutma ihtimali moral yüksekse artar.
 */
export function applyTalk(s: GameState, c: Club, L: ReturnType<typeof ensureLive>) {
  const talk = L.talk!;
  const d = L.gf - L.ga, M = teamMood(c, L);
  const adj = L.adj ?? { att: 0, def: 0, pow: 1 };
  let mood = 0, text = '';
  if (talk === 'bastir') {
    if (d < 0) { adj.att += 0.25; adj.pow *= 1.03; mood = 2; text = '"Bastırın!" dedin; çocuklar soyunma odasından koşarak çıktı.'; }
    else if (d === 0) { adj.att += 0.15; adj.def += 0.05; mood = 1; text = '"Bastırın!" dedin; takım öne yüklendi.'; }
    else { adj.att += 0.1; adj.def += 0.25; mood = 0; text = '"Bastırın!" dedin ama öndeyiz; bekler çok çıktı, arkada boşluk var.'; }
  } else if (talk === 'sakin') {
    if (d > 0) { adj.def -= 0.2; adj.pow *= 1.02; mood = 1; text = '"Sakin olun, oyunu tutun." Takım topu ayağında tutuyor.'; }
    else if (d === 0) { adj.def -= 0.1; mood = 1; text = '"Sakin olun." Takım kontrollü çıktı.'; }
    else { adj.att -= 0.1; adj.def -= 0.05; mood = 0; text = '"Sakin olun" dedin ama gerideyiz; takım fazla yavaş.'; }
  } else if (talk === 'gurur') {
    if (d >= 0) { adj.pow *= 1.05; mood = 5; text = '"Sizinle gurur duyuyorum." Göğüsler kabardı.'; }
    else if (d <= -2) { mood = 3; text = '"Yine de gurur duyuyorum." Teselli oldu ama skoru değiştirmez.'; }
    else { adj.pow *= 1.02; mood = 4; text = '"Gurur duyuyorum, bitmedi!" Çocuklar inandı.'; }
  } else {
    // sert konuşma: moral yüksekse "gösteririz" der, düşükse kırılır
    const works = rand(s) < (d < 0 ? 0.4 : 0.18) + (M - 60) / 200;
    if (works) { adj.pow *= d < 0 ? 1.08 : 1.03; adj.att += d < 0 ? 0.2 : 0; mood = -1; text = 'Sert konuştun, kapıyı çarptın. Takım hırslandı: "Gösteririz hocam!"'; }
    else { adj.pow *= d < 0 ? 0.96 : 0.95; mood = d < 0 ? -4 : -6; text = 'Sert konuştun; çocukların başı öne düştü, ikinci yarıya isteksiz çıktılar.'; }
  }
  L.adj = adj;
  for (const x of onPitch(c, L)) x.p.mood = clamp(x.p.mood + mood, 10, 100);
  add(L, 45, 'kenar', true, text);
}
