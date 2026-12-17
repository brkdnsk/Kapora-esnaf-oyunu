import { describe, expect, it } from 'vitest';
import { newGame } from './state';
import { step } from './reducer';
import { canTezgah, doTezgah, kantinciShift, tezgahUnit, TEZGAH_PER_NIGHT } from './systems/rhythm';
import { makeStaff, refreshCandidates, staffOf } from './systems/staff';

const play = (s: ReturnType<typeof newGame>) => { for (const x of s.pitch.slots) x.status = 'rezerve'; s.pitch.slots[0].status = 'oynaniyor'; };

describe('kantinci ve tezgâh', () => {
  it('oyuncu gecede en çok iki maçta tezgâha geçer', () => {
    const s = newGame(5);
    for (let i = 0; i < TEZGAH_PER_NIGHT; i++) {
      for (const x of s.pitch.slots) if (x.status === 'oynaniyor') x.status = 'oynandi';
      s.pitch.slots[i].status = 'oynaniyor';
      expect(canTezgah(s)).toBeNull();
      doTezgah(s, 12, 4);
    }
    for (const x of s.pitch.slots) if (x.status === 'oynaniyor') x.status = 'oynandi';
    s.pitch.slots[TEZGAH_PER_NIGHT].status = 'oynaniyor';
    expect(canTezgah(s)).toMatch(/yoğun/);
  });
  it('kantinci, oyuncunun geçmediği maçta kendisi satar; geçtiği maça karışmaz', () => {
    const s = newGame(6);
    play(s);
    s.staff.push(makeStaff(s, 'kantinci', 'mid'));
    const c0 = s.cash;
    kantinciShift(s, s.pitch.slots[0]);
    expect(s.cash).toBeGreaterThan(c0);
    expect(s.cash - c0).toBeLessThan(tezgahUnit(s) * 15);
    const c1 = s.cash;
    kantinciShift(s, s.pitch.slots[0]);
    expect(s.cash).toBe(c1);
  });
  it('kantinci yoksa kendiliğinden satış yok', () => {
    const s = newGame(7);
    play(s);
    const c0 = s.cash;
    kantinciShift(s, s.pitch.slots[0]);
    expect(s.cash).toBe(c0);
  });
  it('2. günden itibaren kantinci adayı çıkar ve işe alınabilir', () => {
    const s = newGame(8);
    s.day = 2;
    refreshCandidates(s);
    const c = s.candidates.find((x) => x.role === 'kantinci')!;
    expect(c).toBeTruthy();
    const t = step(s, { type: 'HIRE', id: c.id });
    expect(staffOf(t, 'kantinci')).toBeTruthy();
  });
});
