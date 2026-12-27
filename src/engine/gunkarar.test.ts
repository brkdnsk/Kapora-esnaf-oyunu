import { describe, expect, it } from 'vitest';
import { getEventView, newGame, step, yarin, type GameState } from './index';
import { KARARLAR } from './content/kararlar';
import { kararVer, sonuclandir } from './systems/gunkarar';
import { opensTomorrow, tabOpen, UNLOCKS } from '../ui/unlocks';

/** Günü bitirerek n gün oyna; her kartta ilk açık seçenek */
function play(s: GameState, n: number, each: (s: GameState) => void = () => {}) {
  const end = s.day + n;
  let uid = '';
  for (let i = 0; i < 5000 && s.day < end && s.phase !== 'over'; i++) {
    if (s.activeEvent && s.activeEvent.uid !== uid) { uid = s.activeEvent.uid; each(s); }
    if (s.phase === 'dayEnd') { each(s); s = step(s, { type: 'START_NEXT_DAY' }); }
    else if (s.negotiation) s = step(s, { type: s.negotiation.result ? 'NEG_CLOSE' : 'NEG_LEAVE' });
    else if (s.activeEvent) s = step(s, { type: 'RESOLVE', choice: getEventView(s)!.choices.findIndex((c) => !c.disabled) });
    else s = step(s, { type: 'END_DAY' });
  }
  return s;
}

describe('günün kararı', () => {
  it('her gün bir karar gelir; ikinci günden itibaren kart dünün sonucunu da gösterir', () => {
    const days: number[] = [], withResult: number[] = [];
    play(newGame(77), 20, (s) => {
      if (s.activeEvent?.defId !== 'gunun_karari') return;
      days.push(s.day);
      const top = getEventView(s)!.top;
      if (top) { withResult.push(s.day); expect(top.text.length).toBeGreaterThan(10); }
    });
    expect(days).toEqual(Array.from({ length: 20 }, (_, i) => i + 1));
    expect(withResult).toEqual(days.slice(1));
  });

  it('seçince masraf hemen çıkar, sonuç ertesi sabaha kalır ve bir kez uygulanır', () => {
    const s = newGame(5); s.day = 6; s.cash = 50000;
    kararVer(s, 'kantin_yeni', 0);
    expect(s.cash).toBe(49600);
    expect(yarin.yarin(s)[0].kind).toBe('karar');
    expect(sonuclandir(s)!.delta).toContain('₺');
    expect(s.cash).toBe(50700);
    expect(sonuclandir(s)).toBeNull();
  });

  it('her kararda parasız bir yol var; bütün sonuçlar sayıları bozmadan uygulanır', () => {
    for (const k of KARARLAR) {
      expect(k.opts.length, k.id).toBe(3);
      expect(k.opts.some((o) => !o.cost) || k.opts.some((o) => (o.cost ?? 0) <= 300), k.id).toBe(true);
      k.opts.forEach((o, i) => {
        expect(!!o.p, `${k.id} ${i}`).toBe(!!o.bad);
        for (const tuttu of [true, false]) {
          const s = newGame(9); s.cash = 50000;
          s.karar = { seen: {}, bekleyen: { id: k.id, i, day: 1, tuttu } };
          expect(sonuclandir(s)).not.toBeNull();
          for (const v of [s.cash, s.trust, s.satisfaction, s.life!.huzur, s.pitch.facilities.zemin.condition]) expect(Number.isFinite(v), k.id).toBe(true);
        }
      });
    }
  });

  it('iyi bakılan işte riskli seçenek daha sık tutar', () => {
    const rate = (sat: number) => {
      let n = 0;
      for (let i = 0; i < 300; i++) { const s = newGame(i + 1); s.day = 8; s.satisfaction = sat; kararVer(s, 'deneme', 1); if (s.karar!.bekleyen!.tuttu) n++; }
      return n / 300;
    };
    expect(rate(85)).toBeGreaterThan(rate(25) + 0.25);
  });
});

describe('yarın ve kademeli açılış', () => {
  it('ilk on günün gecesinde rapor hep yarına dair bir şey söyler; 3. gün galeriye randevulu müşteri gelir', () => {
    for (const seed of [3, 14, 159]) {
      let rand3 = false;
      play(newGame(seed), 10, (s) => {
        if (s.phase === 'dayEnd') {
          expect(yarin.yarin(s).length + opensTomorrow(s).length, `gün ${s.day}`).toBeGreaterThan(0);
          if (s.day === 2) expect(yarin.yarin(s).some((l) => l.kind === 'randevu')).toBe(true);
        }
        if (s.day === 3 && s.activeEvent?.ctx.randevu) rand3 = true;
      });
      expect(rand3, `tohum ${seed}`).toBe(true);
    }
  });

  it('ilk gün yalnız Saha ve Hesap sekmeleri var; günde en çok iki yeni bölüm açılır', () => {
    const s = newGame(1);
    expect((['saha', 'galeri', 'kasa', 'yatirim', 'ekip'] as const).filter((t) => tabOpen(s, t))).toEqual(['saha', 'kasa']);
    for (let d = 1; d < 12; d++) expect(opensTomorrow({ ...s, day: d }).length, `gün ${d + 1}`).toBeLessThanOrEqual(2);
    expect(UNLOCKS.every((u) => u.label && u.text)).toBe(true);
  });
});
