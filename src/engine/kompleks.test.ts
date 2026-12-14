import { describe, expect, it } from 'vitest';
import { kompleks, newGame, step } from './index';
import { quiet } from './testkit';

describe('kompleks', () => {
  it('kilitli başlar; açılınca kurulur, gece ek maç ve gelir yazar', () => {
    let s = quiet(newGame(11, 'normal'));
    expect(kompleks.kompleksLocked(s)).toBeTruthy();
    s = structuredClone(s);
    s.season = 2;
    s.cash = 600000;
    s = step(s, { type: 'KOMPLEKS_BUILD' });
    expect(kompleks.level(s)).toBe(1);
    expect(s.cash).toBe(600000 - kompleks.LEVELS[0].cost);
    s = step(s, { type: 'KOMPLEKS_BUILD' });
    expect(kompleks.level(s)).toBe(2);
    const t = structuredClone(s);
    for (const x of t.pitch.slots) if (x.hour >= 19) x.status = 'oynandi';
    kompleks.kompleksDailyClose(t);
    expect(t.pitch.kompleks!.lastMatches).toBeGreaterThan(4);
    expect(t.pitch.kompleks!.lastNet).toBeGreaterThan(0);
  });
});
