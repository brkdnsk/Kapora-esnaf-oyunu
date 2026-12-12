import { describe, expect, it } from 'vitest';
import { newGame, step, sube } from './index';

describe('şubeler', () => {
  it('ilk sezon Çırak iken kilitli; Esnaf olunca açılır, gece ciro yazar', () => {
    let s = newGame(9);
    s.cash = 1_000_000;
    expect(sube.canOpenBranch(s, 'sanayi')).toMatch(/sezon/);
    s.career!.xp = 2000;
    s = step(s, { type: 'BRANCH_OPEN', semt: 'sanayi', manager: 'usta' });
    expect(sube.branches(s).length).toBe(1);
    expect(sube.canOpenBranch(s, 'sanayi')).toMatch(/zaten/);
    for (let i = 0; i < 400 && s.phase === 'playing'; i++) {
      if (s.negotiation) s = step(s, s.negotiation.result ? { type: 'NEG_CLOSE' } : { type: 'NEG_LEAVE' });
      else if (s.activeEvent) s = step(s, { type: 'RESOLVE', choice: 0 });
      else s = step(s, { type: 'END_DAY' });
    }
    expect(sube.branches(s)[0].lastMatches).toBeGreaterThan(0);
    expect(s.ledger.tx.some((t) => t.category === 'sube' && t.amount > 0)).toBe(true);
  });
});
