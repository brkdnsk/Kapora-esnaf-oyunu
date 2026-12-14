import { describe, expect, it } from 'vitest';
import { gelistir, pitch, step } from './index';
import { quiet, withGallery } from './testkit';

describe('küçük geliştirmeler', () => {
  it('her adım ucuzdan pahalıya; kalite artar; 10 adım ≈ bir büyük yükseltme', () => {
    let s = quiet(withGallery(3));
    s.cash = 1_000_000; s.activeEvent = null; s.eventQueue = [];
    const q0 = pitch.facilityScore(s, 'zemin');
    let total = 0, last = 0;
    for (let i = 0; i < gelistir.STEP_MAX; i++) {
      const c = gelistir.stepCost(s, 'zemin');
      expect(c).toBeGreaterThanOrEqual(last);
      last = c; total += c;
      s = step(s, { type: 'FAC_STEP', key: 'zemin' });
    }
    expect(gelistir.stepOf(s, 'zemin')).toBe(10);
    expect(pitch.facilityScore(s, 'zemin')).toBeGreaterThan(q0);
    expect(total).toBeGreaterThan(80_000);
    expect(total).toBeLessThan(110_000);
    expect(step(s, { type: 'FAC_STEP', key: 'zemin' })).toBe(s);
  });
});
