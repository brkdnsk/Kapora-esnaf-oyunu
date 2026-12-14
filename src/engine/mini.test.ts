import { describe, expect, it } from 'vitest';
import { mini, newGame, step } from './index';
import { quiet } from './testkit';

describe('futbol mini oyunları', () => {
  it('penaltı gecesi: yalnız Cuma akşamı, haftada bir; skor sınırlanır, giriş ve kantin kasaya girer', () => {
    const s = quiet(newGame(4, 'normal'));
    s.day = 2; // 1. gün Perşembe → 2. gün Cuma
    s.minute = 19 * 60;
    expect(mini.canMini(s, 'penalti')).not.toBeNull();
    s.minute = 20 * 60 + 30;
    expect(mini.canMini(s, 'penalti')).toBeNull();
    const c0 = s.cash;
    const t = step(s, { type: 'MINI', id: 'penalti', score: 99 });
    const fee = mini.penaltiGuests(s) * mini.penaltiFee(s);
    expect(t.cash - c0).toBe(fee + 5 * 400 + mini.penaltiGuests(s) * 60 - mini.PENALTI_PRIZE);
    expect(t.minute).toBe(s.minute + 30);
    expect(step(t, { type: 'MINI', id: 'penalti', score: 3 })).toBe(t);
    const sat = structuredClone(s);
    sat.day = 3;
    expect(mini.canMini(sat, 'penalti')).not.toBeNull();
  });
});
