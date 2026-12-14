import { describe, expect, it } from 'vitest';
import { kompleks, newGame, step } from './index';
import { quiet } from './testkit';

const finish = (s: ReturnType<typeof newGame>) => {
  const b = s.pitch.kompleks!.building!;
  for (let i = 0; i < b.days; i++) kompleks.kompleksDailyClose(s);
};

describe('kompleks', () => {
  it('kilitli başlar; 15. gün ve güven 50 ile erken açılır', () => {
    const s = quiet(newGame(11, 'normal'));
    expect(kompleks.kompleksLocked(s)).toBeTruthy();
    s.day = kompleks.EARLY_DAY; s.trust = kompleks.EARLY_TRUST;
    expect(kompleks.kompleksLocked(s)).toBeNull();
  });
  it('inşaat günlerce sürer, bitince açılış kartı; gece ek maç ve gelir yazar', () => {
    let s = quiet(newGame(11, 'normal'));
    s.season = 2;
    s.cash = 600000;
    s = step(s, { type: 'KOMPLEKS_BUILD' });
    expect(kompleks.level(s)).toBe(0);
    expect(kompleks.building(s)?.days).toBe(kompleks.LEVELS[0].days);
    expect(s.cash).toBe(600000 - kompleks.LEVELS[0].cost);
    expect(kompleks.canBuild(s)).toBe('İnşaat sürüyor');
    finish(s);
    expect(kompleks.level(s)).toBe(1);
    expect(s.eventQueue.some((e) => e.defId === 'kompleks_acilis')).toBe(true);
    s.eventQueue = []; s.activeEvent = null;
    s = step(s, { type: 'KOMPLEKS_BUILD' });
    finish(s);
    expect(kompleks.level(s)).toBe(2);
    const t = structuredClone(s);
    for (const x of t.pitch.slots) if (x.hour >= 19) x.status = 'oynandi';
    kompleks.kompleksDailyClose(t);
    expect(t.pitch.kompleks!.lastMatches).toBeGreaterThan(4);
    expect(t.pitch.kompleks!.lastNet).toBeGreaterThan(0);
  });
});
