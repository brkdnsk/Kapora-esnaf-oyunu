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

describe('frikik, hakem, sektirme', () => {
  it('frikik haftada bir; gol saha talebini üç gün artırır', async () => {
    const { pitch } = await import('./index');
    const s = quiet(newGame(6, 'normal'));
    s.day = 3; s.minute = 12 * 60;
    expect(mini.canMini(s, 'frikik')).toBeNull();
    const t = step(s, { type: 'MINI', id: 'frikik', score: 3 });
    expect(mini.miniDemandMul(t)).toBeCloseTo(1.21, 5);
    const u = structuredClone(t); u.mini!.buzzUntil = 0;
    expect(pitch.demand(t, 20) / pitch.demand(u, 20)).toBeCloseTo(1.21, 5);
    expect(mini.canMini(t, 'frikik')).not.toBeNull();
    const later = structuredClone(t); later.day = 10; later.minute = 12 * 60;
    expect(mini.canMini(later, 'frikik')).toBeNull();
    expect(mini.miniDemandMul(later)).toBe(1);
  });
  it('hakem: yalnız kavgada düdük alınınca; iyi hakemlik güven getirir', () => {
    const s = quiet(newGame(7, 'normal'));
    s.minute = 20 * 60;
    expect(mini.canMini(s, 'hakem')).not.toBeNull();
    mini.callReferee(s);
    expect(mini.canMini(s, 'hakem')).toBeNull();
    const t = step(s, { type: 'MINI', id: 'hakem', score: 6 });
    expect(t.trust).toBe(Math.min(100, s.trust + 2));
    expect(mini.canMini(t, 'hakem')).not.toBeNull();
  });
  it('sektirme: okul yoksa kapalı; varsa hafta sonu öğrenci getirir', async () => {
    const { gunduz } = await import('./index');
    const s = quiet(newGame(8, 'normal'));
    s.day = 3; s.minute = 11 * 60; // Cumartesi
    expect(mini.canMini(s, 'sektirme')).not.toBeNull();
    s.pitch.extras = { ...(s.pitch.extras ?? {}), okul: { level: 1 } } as never;
    expect(mini.canMini(s, 'sektirme')).toBeNull();
    const k0 = gunduz.okulKids(s);
    const t = step(s, { type: 'MINI', id: 'sektirme', score: 99 });
    expect(gunduz.okulKids(t)).toBe(k0 + 6);
  });
});
