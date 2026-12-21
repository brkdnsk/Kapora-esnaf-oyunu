import { describe, expect, it } from 'vitest';
import { getEventView, kulup, newGame, step, upgradeSave } from './index';
import type { GameState } from './types';

const LIVE = ['kulup_devre', 'kulup_penalti', 'kulup_olay', 'kulup_an', 'kulup_frikik'];
function withClub(seed = 9): GameState {
  const s = newGame(seed);
  s.day = 14; s.minute = 12 * 60; s.trust = 60; s.cash = 900_000; s.activeEvent = null; s.eventQueue = [];
  s.pitch.extras = { tribun: { level: 1, condition: 100 } };
  kulup.foundClub(s, 'Deneme Spor', '#3f8fe8');
  return s;
}
function start(s: GameState) {
  const m = kulup.nextMatch(s.club!)!, home = m.home === s.club!.name;
  kulup.kickoff(s, s.club!, { opp: home ? m.away : m.home, home });
  s.activeEvent = s.eventQueue.shift()!;
  return s;
}
/** Maçı bitirir; kritik anda pick(an) seçilir, diğer kartlarda 0 */
function play(s: GameState, pick: (s: GameState) => number, seen: string[] = []) {
  for (let i = 0; i < 40 && LIVE.includes(s.activeEvent?.defId ?? ''); i++) {
    const id = s.activeEvent!.defId;
    seen.push(id);
    s = step(s, { type: 'RESOLVE', choice: id === 'kulup_an' ? pick(s) : 0 });
  }
  return s;
}

describe('kritik an', () => {
  it('her maçta 2-3 kritik an; biri ilk yarıda, skor olaylarla tutar', () => {
    let total = 0;
    for (let seed = 1; seed <= 150; seed++) {
      const seen: string[] = [];
      const s = play(start(withClub(seed)), (st) => st.club!.live!.an!.def, seen);
      const L = s.club!.live!;
      expect(L.phase).toBe('bitti');
      const ans = seen.filter((x) => x === 'kulup_an').length;
      expect(L.anlar!.length).toBeGreaterThanOrEqual(2);
      expect(L.anlar!.length).toBeLessThanOrEqual(3);
      expect(ans).toBeLessThanOrEqual(L.anlar!.length);
      expect(L.anlar!.filter((a) => a.min < 45).length).toBe(1);
      expect(new Set(L.anlar!.map((a) => a.side)).size).toBe(2);
      expect(L.events.filter((e) => e.kind === 'gol' && e.me).length).toBe(L.gf);
      expect(L.events.filter((e) => e.kind === 'gol' && !e.me).length).toBe(L.ga);
      const mins = L.events.map((e) => e.min);
      expect(mins).toEqual([...mins].sort((a, b) => a - b));
      total += ans;
    }
    expect(total / 150).toBeGreaterThan(2);
  });

  it('durumu doğru okuyan daha çok gol atar, daha az yer', () => {
    const run = (right: boolean) => {
      let gf = 0, ga = 0;
      for (let seed = 1; seed <= 300; seed++) {
        const s = play(start(withClub(seed)), (st) => {
          const an = st.club!.live!.an!;
          const best = kulup.SITS[an.side][an.sit].best;
          return right ? best : (best + 1) % 3;
        });
        gf += s.club!.live!.gf; ga += s.club!.live!.ga;
      }
      return { gf: gf / 300, ga: ga / 300 };
    };
    const ok = run(true), bad = run(false);
    console.log(`kritik an: doğru ${ok.gf.toFixed(2)}-${ok.ga.toFixed(2)} · yanlış ${bad.gf.toFixed(2)}-${bad.ga.toFixed(2)}`);
    expect(ok.gf - ok.ga).toBeGreaterThan(bad.gf - bad.ga + 0.2);
  });

  it('şans: doğru seçenek ve güçlü oyuncu artırır', () => {
    const s = start(withClub(4));
    const c = s.club!, L = c.live!;
    const who = kulup.onPitch(c, L).find((x) => x.pos === 'F')!;
    const an = { min: 30, side: 'hucum' as const, sit: 'birebir', who: who.p.id, def: 0 };
    const right = kulup.anChance(s, c, L, an, 0), wrong = kulup.anChance(s, c, L, an, 1);
    expect(right).toBeGreaterThan(wrong);
    who.p.power += 25;
    expect(kulup.anChance(s, c, L, an, 0)).toBeGreaterThan(right);
    who.p.power -= 25;
    const d = { min: 60, side: 'savunma' as const, sit: 'birebir', who: who.p.id, def: 1 };
    expect(kulup.anChance(s, c, L, d, 2)).toBeGreaterThan(kulup.anChance(s, c, L, d, 1));
  });

  it('kayarak müdahale kart ve penaltı riski taşır, pozisyon almak taşımaz', () => {
    const cards = (choice: number) => {
      let n = 0, pens = 0;
      for (let seed = 1; seed <= 300; seed++) {
        const s = play(start(withClub(seed)), (st) => (st.club!.live!.an!.side === 'savunma' ? choice : 0));
        const L = s.club!.live!;
        n += L.events.filter((e) => (e.kind === 'kart' || e.kind === 'kirmizi') && /kaydı|ayağa|geç kaldı/.test(e.text)).length;
        pens += L.events.filter((e) => e.kind === 'penalti' && !e.me).length;
      }
      return { n, pens };
    };
    const slide = cards(0), stand = cards(1);
    expect(slide.n).toBeGreaterThan(20);
    expect(slide.pens).toBeGreaterThan(5);
    expect(stand.n).toBe(0);
    expect(stand.pens).toBe(0);
  });

  it('çalım penaltıya ve frikiğe bağlanır; frikikte iyi vuruş daha çok gol', () => {
    const seen: string[] = [];
    for (let seed = 1; seed <= 200; seed++) play(start(withClub(seed)), (st) => (st.club!.live!.an!.side === 'hucum' ? 2 : 1), seen);
    expect(seen.filter((x) => x === 'kulup_frikik').length).toBeGreaterThan(5);
    const pens = seen.filter((x, i) => x === 'kulup_penalti' && seen[i - 1] === 'kulup_an').length;
    expect(pens).toBeGreaterThan(5);
    // frikik kalitesi
    const fk = (q: number) => {
      let g = 0;
      for (let seed = 1; seed <= 200; seed++) {
        const s = start(withClub(seed));
        const L = s.club!.live!;
        L.an = { min: 30, side: 'hucum', sit: 'kanat', who: kulup.onPitch(s.club!, L)[5].id!, def: 0 };
        L.phase = 'frikik';
        s.activeEvent = { uid: 'fk', defId: 'kulup_frikik', ctx: { taker: 'X', min: 30 } };
        const n0 = L.events.length;
        const t = step(s, { type: 'RESOLVE', choice: q });
        if (t.club!.live!.events[n0].kind === 'gol') g++;
      }
      return g;
    };
    expect(fk(0)).toBeGreaterThan(fk(1) * 2);
    expect(fk(2)).toBeLessThan(fk(1));
  });

  it('kritik anda kaydedilip açılan maç kaldığı yerden biter', () => {
    for (let seed = 1; seed <= 40; seed++) {
      let s = start(withClub(seed));
      if (s.activeEvent!.defId !== 'kulup_an') continue;
      s = upgradeSave(JSON.parse(JSON.stringify(s)));
      expect(getEventView(s)!.choices.length).toBe(3);
      s = play(s, () => 1);
      expect(s.club!.live!.phase).toBe('bitti');
      expect(s.club!.week).toBe(2);
    }
  });
});

describe('devre arası konuşması', () => {
  /** Devre arasına gelir, skoru zorlar */
  function half(seed: number, gf: number, ga: number) {
    let s = start(withClub(seed));
    for (let i = 0; i < 6 && s.activeEvent?.defId !== 'kulup_devre'; i++) s = step(s, { type: 'RESOLVE', choice: 1 });
    const L = s.club!.live!;
    L.events = L.events.filter((e) => e.kind !== 'gol');
    L.gf = gf; L.ga = ga;
    return s;
  }
  it('yalnız devre arasında seçilir, plan kartıyla uygulanır', () => {
    const s0 = withClub(2);
    expect(step(s0, { type: 'CLUB_TALK', talk: 'bastir' })).toBe(s0);
    let s = half(2, 0, 1);
    s = step(s, { type: 'CLUB_TALK', talk: 'bastir' });
    expect(s.club!.live!.talk).toBe('bastir');
    s = step(s, { type: 'CLUB_TALK', talk: null });
    expect(s.club!.live!.talk).toBeUndefined();
    s = step(s, { type: 'CLUB_TALK', talk: 'gurur' });
    s = step(s, { type: 'RESOLVE', choice: 0 });
    expect(s.club!.live!.events.some((e) => e.min === 45 && /gurur/i.test(e.text))).toBe(true);
  });

  it('etkisi skora bağlı: öndeyken "bastırın" arkayı açar, gerideyken ateşler', () => {
    const adj = (gf: number, ga: number, talk: 'bastir' | 'sakin' | 'gurur' | 'hayal', seed = 3) => {
      let s = half(seed, gf, ga);
      s = step(s, { type: 'CLUB_TALK', talk });
      const before = kulup.onPitch(s.club!, s.club!.live!).map((x) => [x.p.id, x.p.mood] as const);
      s.club!.live!.anlar = []; // ikinci yarıyı kesmesin
      const L = s.club!.live!;
      kulup.halftime(s, 'devam');
      const mood = before.reduce((a, [id, m]) => a + (s.club!.players.find((p) => p.id === id)!.mood - m), 0) / before.length;
      return { ...L.adj!, mood };
    };
    expect(adj(0, 1, 'bastir').att).toBeGreaterThan(0.2);
    expect(adj(0, 1, 'bastir').pow).toBeGreaterThan(1);
    expect(adj(2, 0, 'bastir').def).toBeGreaterThan(0.2);
    expect(adj(2, 0, 'sakin').def).toBeLessThan(0);
    expect(adj(0, 2, 'sakin').att).toBeLessThan(0);
    expect(adj(1, 0, 'gurur').mood).toBeGreaterThan(3);
    expect(adj(1, 0, 'gurur').pow).toBeGreaterThan(1);
    // sert konuşma: gerideyken bazen tutar, öndeyken çoğu kez kırar
    let worksBehind = 0, worksAhead = 0;
    for (let seed = 1; seed <= 80; seed++) {
      if (adj(0, 1, 'hayal', seed).pow > 1) worksBehind++;
      if (adj(2, 0, 'hayal', seed).pow > 1) worksAhead++;
    }
    expect(worksBehind).toBeGreaterThan(12);
    expect(worksBehind).toBeLessThan(60);
    expect(worksAhead).toBeLessThan(worksBehind);
  });
});
