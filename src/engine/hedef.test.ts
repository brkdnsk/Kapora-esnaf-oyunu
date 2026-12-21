import { describe, expect, it } from 'vitest';
import { newGame } from './state';
import { step } from './reducer';
import { quiet } from './testkit';
import * as career from './systems/career';
import { startNextDay } from './clock';

describe('günün hedefi: ilk üç gün öğretici', () => {
  it('1-3. günde elle yazılmış hedefler gelir, 4. günden itibaren karışık', () => {
    const s = quiet(newGame(61));
    expect(s.career!.jobs.map((j) => j.kind)).toEqual(career.TUTORIAL_JOBS[1].map((j) => j.kind));
    expect(s.career!.jobs.every((j) => j.tip)).toBe(true);
    for (const d of [2, 3]) {
      s.phase = 'dayEnd';
      startNextDay(s);
      expect(s.day).toBe(d);
      expect(s.career!.jobs.map((j) => j.kind)).toEqual(career.TUTORIAL_JOBS[d].map((j) => j.kind));
    }
    startNextDay(s);
    expect(career.isTutorialDay(s)).toBe(false);
    expect(s.career!.jobs.length).toBe(3);
    expect(s.career!.jobs.some((j) => j.tip)).toBe(false);
  });

  it('coşturma hedefi sahaya dokununca biter', () => {
    let s = quiet(newGame(62));
    const sl = s.pitch.slots.find((x) => x.hour === 20)!;
    Object.assign(sl, { status: 'oynaniyor', teamName: 'Test FK' });
    s.minute = 20 * 60 + 5;
    const j = s.career!.jobs.find((x) => x.kind === 'cheer')!;
    expect(j.done).toBe(false);
    s = step(s, { type: 'CHEER' });
    expect(s.career!.jobs.find((x) => x.kind === 'cheer')!.done).toBe(true);
  });

  it('ilan hedefi araç ilana konunca biter', () => {
    const s = quiet(newGame(63));
    const v = s.gallery.vehicles[0];
    v.listPrice = null;
    const job = { kind: 'list' as const, target: 1, done: false };
    expect(career.jobProgress(s, job)[0]).toBe(0);
    v.listPrice = 400000;
    expect(career.jobProgress(s, job)[0]).toBe(1);
  });
});
